import asyncio
import json
from datetime import datetime, timezone
from types import SimpleNamespace
from uuid import uuid4

import httpx
import pytest
from fastapi import HTTPException
from google.genai import errors as genai_errors

from backend.app.api.routes import roadmaps as roadmap_routes
from backend.app.core import authorization
from backend.app.core.authorization import Principal, Role
from backend.app.main import app
from backend.app.models.recommendation import CareerDomain
from backend.app.models.roadmap import (
    GeminiRoadmapPlan,
    RoadmapDuration,
    RoadmapGenerationRequest,
    RoadmapHistoryResponse,
    RoadmapProgressUpdate,
    RoadmapResponse,
)
from backend.app.models.skill_gap import (
    CurrentSkill,
    ProficiencyLevel,
    SkillGapRequest,
)
from backend.app.services import roadmaps as roadmap_service
from backend.app.services.skill_gap import analyze_skill_gap


def make_skill_gap_request(**overrides: object) -> SkillGapRequest:
    data: dict[str, object] = {
        "career_domain": CareerDomain.PYTHON_DEVELOPMENT,
        "current_skills": [
            {"skill": "Python", "proficiency": "advanced"},
            {"skill": "Git", "proficiency": "beginner"},
            {"skill": "JavaScript", "proficiency": "intermediate"},
        ],
    }
    data.update(overrides)
    return SkillGapRequest.model_validate(data)


def make_roadmap_request(**overrides: object) -> RoadmapGenerationRequest:
    data: dict[str, object] = {
        "career_domain": CareerDomain.PYTHON_DEVELOPMENT,
        "duration": RoadmapDuration.CUSTOM,
        "custom_duration_days": 7,
        "current_skills": [
            {"skill": "Python", "proficiency": "beginner"},
        ],
        "study_hours_per_week": 8,
    }
    data.update(overrides)
    return RoadmapGenerationRequest.model_validate(data)


def roadmap_plan_json() -> str:
    return json.dumps(
        {
            "overview": (
                "Build a foundation in Python backend development through short daily "
                "practice, one practical assignment, and a reviewed project milestone."
            ),
            "weekly_plans": [
                {
                    "week_number": 1,
                    "weekly_goal": "Create a small tested API and understand its request flow.",
                    "learning_topics": ["Python API fundamentals", "Request validation"],
                    "technologies": ["Python", "FastAPI"],
                    "daily_tasks": [
                        {
                            "day_in_week": day,
                            "title": f"Practice API task {day}",
                            "description": "Implement and test one focused API behavior.",
                            "estimated_minutes": 45,
                        }
                        for day in range(1, 6)
                    ],
                    "learning_resource_ids": ["verified-course"],
                    "practical_assignment": {
                        "title": "Build a small API",
                        "instructions": (
                            "Create a small API endpoint, validate its input, and add tests."
                        ),
                        "deliverable": "A tested API endpoint",
                    },
                    "milestone": {
                        "title": "Working API milestone",
                        "evidence": "Show a passing test run and a documented endpoint.",
                    },
                    "assessment": {
                        "title": "API fundamentals review",
                        "instructions": "Explain the request and validation flow.",
                        "success_criteria": ["Tests pass", "Validation errors are clear"],
                    },
                }
            ],
            "projects": [
                {
                    "title": "Personal learning tracker",
                    "description": (
                        "Build a small application that tracks a learning goal and progress."
                    ),
                    "skills_practiced": ["Python", "API development"],
                    "week_start": 1,
                    "week_end": 1,
                }
            ],
            "verified_certification_ids": ["verified-certification"],
        }
    )


class Snapshot:
    def __init__(
        self,
        document_id: str,
        data: dict[str, object] | None,
    ) -> None:
        self.id = document_id
        self._data = data
        self.exists = data is not None

    def to_dict(self) -> dict[str, object] | None:
        return self._data


class DocumentReference:
    def __init__(self, database: "FakeFirestore", collection: str, document_id: str) -> None:
        self.database = database
        self.collection = collection
        self.document_id = document_id

    def get(self, transaction: object | None = None) -> Snapshot:
        data = self.database.documents.get((self.collection, self.document_id))
        return Snapshot(self.document_id, data)

    def create(self, data: dict[str, object]) -> None:
        key = (self.collection, self.document_id)
        if key in self.database.documents:
            raise AssertionError("Document already exists.")
        self.database.documents[key] = data

    def update(self, data: dict[str, object]) -> None:
        key = (self.collection, self.document_id)
        if key not in self.database.documents:
            raise AssertionError("Document does not exist.")
        self.database.documents[key].update(data)


class Collection:
    def __init__(self, database: "FakeFirestore", name: str) -> None:
        self.database = database
        self.name = name
        self.filters: list[tuple[str, str, object]] = []
        self.limit_value: int | None = None

    def where(self, field: str, operator: str, value: object) -> "Collection":
        self.filters.append((field, operator, value))
        return self

    def order_by(self, _field: str, **_kwargs: object) -> "Collection":
        return self

    def limit(self, value: int) -> "Collection":
        self.limit_value = value
        return self

    def stream(self) -> list[Snapshot]:
        if self.name == "resources":
            snapshots = [
                Snapshot(document_id, record)
                for document_id, record in self.database.resources
            ]
        else:
            snapshots = [
                Snapshot(document_id, record)
                for (collection, document_id), record in self.database.documents.items()
                if collection == self.name
            ]
        for field, operator, value in self.filters:
            if operator != "==":
                raise AssertionError(f"Unexpected filter operator: {operator}")
            snapshots = [
                item for item in snapshots
                if item.to_dict() and item.to_dict().get(field) == value
            ]
        if self.limit_value is not None:
            snapshots = snapshots[:self.limit_value]
        return snapshots

    def document(self, document_id: str) -> DocumentReference:
        return DocumentReference(self.database, self.name, document_id)


class Batch:
    def __init__(self) -> None:
        self.operations: list[tuple[str, DocumentReference, dict[str, object]]] = []

    def create(self, reference: DocumentReference, data: dict[str, object]) -> None:
        self.operations.append(("create", reference, data))

    def update(self, reference: DocumentReference, data: dict[str, object]) -> None:
        self.operations.append(("update", reference, data))

    def commit(self) -> None:
        for operation, reference, data in self.operations:
            if operation == "create":
                reference.create(data)
            else:
                reference.update(data)


class Transaction:
    def get(self, _reference: DocumentReference) -> None:
        raise AssertionError("Document reads use reference.get(transaction=...).")

    def update(self, reference: DocumentReference, data: dict[str, object]) -> None:
        reference.update(data)

    def create(self, reference: DocumentReference, data: dict[str, object]) -> None:
        reference.create(data)


class FakeFirestore:
    def __init__(self) -> None:
        self.documents: dict[tuple[str, str], dict[str, object]] = {}
        self.resources = [
            (
                "verified-course",
                {
                    "isPublished": True,
                    "isVerified": True,
                    "resourceType": "course",
                    "title": "Verified Python Learning Resource",
                    "provider": "Example University",
                    "url": "https://example.test/learn",
                    "domains": [CareerDomain.PYTHON_DEVELOPMENT.value],
                    "skills": ["Python", "API development"],
                },
            ),
            (
                "verified-certification",
                {
                    "isPublished": True,
                    "isVerified": True,
                    "resourceType": "certification",
                    "title": "Verified Python Credential",
                    "url": "https://example.test/cert",
                    "domains": [CareerDomain.PYTHON_DEVELOPMENT.value],
                },
            ),
            (
                "unverified-course",
                {
                    "isPublished": True,
                    "isVerified": False,
                    "resourceType": "course",
                    "title": "Unverified",
                    "url": "https://example.test/unverified",
                },
            ),
        ]

    def collection(self, name: str) -> Collection:
        return Collection(self, name)

    def batch(self) -> Batch:
        return Batch()

    def transaction(self) -> Transaction:
        return Transaction()


def make_client(plan_text: str | None = None, error: Exception | None = None):
    response = SimpleNamespace(
        text=plan_text,
        usage_metadata=SimpleNamespace(
            prompt_token_count=100,
            candidates_token_count=500,
            total_token_count=600,
        ),
    )
    prompts: list[str] = []
    configs: list[object] = []

    def generate_content(**kwargs: object):
        prompts.append(str(kwargs["contents"]))
        configs.append(kwargs["config"])
        if error is not None:
            raise error
        return response

    client = SimpleNamespace(
        models=SimpleNamespace(generate_content=generate_content)
    )
    return client, response, prompts, configs


def make_generated_roadmap(
    monkeypatch: pytest.MonkeyPatch,
    database: FakeFirestore,
    *,
    plan_text: str | None = None,
    error: Exception | None = None,
) -> tuple[RoadmapResponse, list[str], list[object]]:
    client, _response, prompts, configs = make_client(
        plan_text or roadmap_plan_json(),
        error,
    )
    monkeypatch.setattr(roadmap_service, "get_firestore_client", lambda: database)
    monkeypatch.setattr(roadmap_service, "get_gemini_client", lambda: client)
    roadmap = roadmap_service.create_roadmap(
        uid="student-uid",
        college_id="college-1",
        request=make_roadmap_request(),
    )
    return roadmap, prompts, configs


def test_skill_gap_analysis_scores_proficiency_and_orders_gaps() -> None:
    result = analyze_skill_gap(make_skill_gap_request())

    assert result.career_path == "Python Developer"
    assert 0 < result.skill_match_percentage < 100
    assert any(item.skill == "Python" for item in result.strong_skills)
    assert any(item.skill == "API development" for item in result.missing_skills)
    assert result.recommended_learning_order[:2] == [
        "Programming fundamentals",
        "API development",
    ]
    assert result.total_estimated_learning_hours > 0
    assert result.unmatched_skills == ["JavaScript"]


def test_skill_gap_request_rejects_duplicate_and_unstarted_skills() -> None:
    with pytest.raises(ValueError, match="duplicates"):
        make_skill_gap_request(
            current_skills=[
                {"skill": "Python", "proficiency": "beginner"},
                {"skill": " python ", "proficiency": "advanced"},
            ]
        )
    with pytest.raises(ValueError, match="must have beginner"):
        make_skill_gap_request(
            current_skills=[
                {"skill": "Python", "proficiency": "not_started"},
            ]
        )


def test_roadmap_generation_uses_verified_resources_and_persists_usage(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    database = FakeFirestore()
    roadmap, prompts, configs = make_generated_roadmap(monkeypatch, database)

    assert roadmap.duration_days == 7
    assert roadmap.duration_label == "7-day custom plan"
    assert len(roadmap.weekly_plans) == 1
    assert len(roadmap.weekly_plans[0].daily_tasks) == 5
    assert roadmap.weekly_plans[0].learning_resources[0].resource_id == "verified-course"
    assert roadmap.certifications[0].resource_id == "verified-certification"
    assert roadmap.progress.percentage == 0
    assert roadmap.progress.total_items == 10
    assert "unverified-course" not in prompts[0]
    assert "https://example.test/learn" not in prompts[0]
    assert configs[0].response_schema is GeminiRoadmapPlan
    stored = database.documents[("roadmaps", roadmap.roadmap_id)]
    assert stored["ownerUid"] == "student-uid"
    usage = [
        record for (collection, _), record in database.documents.items()
        if collection == "ai_usage"
    ]
    assert usage[0]["feature"] == "learning_roadmap"
    assert usage[0]["totalTokens"] == 600


def test_roadmap_progress_is_transactional_and_recalculated(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    database = FakeFirestore()
    roadmap, _, _ = make_generated_roadmap(monkeypatch, database)
    monkeypatch.setattr(roadmap_service.firestore, "transactional", lambda function: function)
    update = RoadmapProgressUpdate(
        item_type="task",
        item_id=roadmap.weekly_plans[0].daily_tasks[0].id,
        completed=True,
    )

    changed = roadmap_service.update_roadmap_progress(
        uid="student-uid",
        roadmap_id=roadmap.roadmap_id,
        update=update,
    )

    assert changed.progress.completed_items == 1
    assert changed.progress.percentage == 10
    assert changed.weekly_plans[0].daily_tasks[0].completed
    assert changed.updated_at > roadmap.updated_at
    events = [
        record for (collection, _), record in database.documents.items()
        if collection == "progress_events"
    ]
    assert len(events) == 1
    assert events[0]["ownerUid"] == "student-uid"


def test_roadmap_progress_tracks_practical_assignments(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    database = FakeFirestore()
    roadmap, _, _ = make_generated_roadmap(monkeypatch, database)
    monkeypatch.setattr(roadmap_service.firestore, "transactional", lambda function: function)

    changed = roadmap_service.update_roadmap_progress(
        uid="student-uid",
        roadmap_id=roadmap.roadmap_id,
        update=RoadmapProgressUpdate(
            item_type="assignment",
            item_id=roadmap.weekly_plans[0].practical_assignment.id,
            completed=True,
        ),
    )

    assert changed.weekly_plans[0].practical_assignment.completed
    assert changed.progress.completed_items == 1
    assert changed.progress.percentage == 10


def test_roadmap_progress_counts_certifications(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    database = FakeFirestore()
    roadmap, _, _ = make_generated_roadmap(monkeypatch, database)
    monkeypatch.setattr(roadmap_service.firestore, "transactional", lambda function: function)

    changed = roadmap_service.update_roadmap_progress(
        uid="student-uid",
        roadmap_id=roadmap.roadmap_id,
        update=RoadmapProgressUpdate(
            item_type="certification",
            item_id=roadmap.certifications[0].resource_id,
            completed=True,
        ),
    )

    assert changed.progress.completed_items == 1
    assert changed.progress.total_items == 10
    assert changed.progress.percentage == 10
    assert changed.progress.completed_certification_ids == [
        roadmap.certifications[0].resource_id
    ]


def test_roadmap_progress_rejects_another_users_document(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    database = FakeFirestore()
    roadmap, _, _ = make_generated_roadmap(monkeypatch, database)
    database.documents[("roadmaps", roadmap.roadmap_id)]["ownerUid"] = "other-user"
    monkeypatch.setattr(roadmap_service.firestore, "transactional", lambda function: function)

    with pytest.raises(HTTPException) as error:
        roadmap_service.update_roadmap_progress(
            uid="student-uid",
            roadmap_id=roadmap.roadmap_id,
            update=RoadmapProgressUpdate(
                item_type="project",
                item_id=roadmap.projects[0].id,
                completed=True,
            ),
        )

    assert error.value.status_code == 404


def test_roadmap_regeneration_uses_progress_and_preserves_old_plan(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    database = FakeFirestore()
    initial, prompts, _ = make_generated_roadmap(monkeypatch, database)
    monkeypatch.setattr(roadmap_service.firestore, "transactional", lambda function: function)
    roadmap_service.update_roadmap_progress(
        uid="student-uid",
        roadmap_id=initial.roadmap_id,
        update=RoadmapProgressUpdate(
            item_type="task",
            item_id=initial.weekly_plans[0].daily_tasks[0].id,
            completed=True,
        ),
    )
    client, _, regeneration_prompts, _ = make_client(roadmap_plan_json())
    monkeypatch.setattr(roadmap_service, "get_gemini_client", lambda: client)

    regenerated = roadmap_service.regenerate_user_roadmap(
        uid="student-uid",
        college_id="college-1",
        roadmap_id=initial.roadmap_id,
        regeneration=roadmap_service.RoadmapRegenerationRequest(
            focus_notes="Continue from completed API foundations."
        ),
    )

    assert regenerated.roadmap_id != initial.roadmap_id
    assert regenerated.source_roadmap_id == initial.roadmap_id
    assert regenerated.progress.percentage == 0
    assert "Practice API task 1" in regeneration_prompts[0]
    assert database.documents[("roadmaps", initial.roadmap_id)]["status"] == "superseded"
    assert database.documents[("roadmaps", regenerated.roadmap_id)]["ownerUid"] == "student-uid"


def test_gemini_quota_errors_are_explicit_and_usage_is_recorded(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    database = FakeFirestore()
    client, _, _, _ = make_client(error=genai_errors.APIError(429, {"message": "quota"}))
    monkeypatch.setattr(roadmap_service, "get_firestore_client", lambda: database)
    monkeypatch.setattr(roadmap_service, "get_gemini_client", lambda: client)

    with pytest.raises(HTTPException) as error:
        roadmap_service.create_roadmap(
            uid="student-uid",
            college_id=None,
            request=make_roadmap_request(),
        )

    assert error.value.status_code == 429
    usage = next(
        record for (collection, _), record in database.documents.items()
        if collection == "ai_usage"
    )
    assert usage["status"] == "failed"
    assert usage["errorCategory"] == "quota_exceeded"


def test_roadmap_endpoints_enforce_student_access_and_return_api_shapes(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    database = FakeFirestore()
    roadmap, _, _ = make_generated_roadmap(monkeypatch, database)
    principal = [
        Principal(
            uid="student-uid",
            role=Role.STUDENT,
            college_id="college-1",
            auth_version=1,
        )
    ]
    app.dependency_overrides[authorization.get_current_principal] = lambda: principal[0]
    skill_gap_result = analyze_skill_gap(make_skill_gap_request())
    history = RoadmapHistoryResponse(items=[roadmap])
    monkeypatch.setattr(roadmap_routes, "analyze_skill_gap", lambda _request: skill_gap_result)
    monkeypatch.setattr(
        roadmap_routes,
        "create_roadmap",
        lambda **_kwargs: roadmap,
    )
    monkeypatch.setattr(
        roadmap_routes,
        "list_user_roadmaps",
        lambda **_kwargs: history,
    )
    monkeypatch.setattr(
        roadmap_routes,
        "get_user_roadmap",
        lambda **_kwargs: roadmap,
    )
    monkeypatch.setattr(
        roadmap_routes,
        "update_roadmap_progress",
        lambda **_kwargs: roadmap,
    )
    monkeypatch.setattr(
        roadmap_routes,
        "regenerate_user_roadmap",
        lambda **_kwargs: roadmap,
    )

    async def request_routes() -> list[httpx.Response]:
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://test",
        ) as client:
            skill_gap = await client.post(
                "/api/v1/skill-gaps/analyze",
                json=make_skill_gap_request().model_dump(mode="json"),
            )
            created = await client.post(
                "/api/v1/roadmaps",
                json=make_roadmap_request().model_dump(mode="json"),
            )
            history_response = await client.get("/api/v1/roadmaps")
            one = await client.get(f"/api/v1/roadmaps/{roadmap.roadmap_id}")
            progress = await client.patch(
                f"/api/v1/roadmaps/{roadmap.roadmap_id}/progress",
                json={
                    "item_type": "project",
                    "item_id": roadmap.projects[0].id,
                    "completed": True,
                },
            )
            regenerated = await client.post(
                f"/api/v1/roadmaps/{roadmap.roadmap_id}/regenerate",
                json={"focus_notes": "Focus on the next project milestone."},
            )
            return [skill_gap, created, history_response, one, progress, regenerated]

    try:
        responses = asyncio.run(request_routes())
    finally:
        app.dependency_overrides.pop(authorization.get_current_principal, None)

    assert [response.status_code for response in responses] == [
        200, 201, 200, 200, 200, 201,
    ]
    assert responses[0].json()["skill_match_percentage"] == skill_gap_result.skill_match_percentage
    assert len(responses[2].json()["items"]) == 1
    assert len(responses[3].json()["weekly_plans"]) == 1

