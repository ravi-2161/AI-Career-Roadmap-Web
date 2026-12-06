import asyncio
import json
from datetime import datetime, timezone
from types import SimpleNamespace
from uuid import UUID, uuid4

import httpx
import pytest
from fastapi import HTTPException
from google.genai import errors as genai_errors

from backend.app.core import authorization
from backend.app.core.authorization import Principal, Role
from backend.app.core.config import Settings, settings
from backend.app.api.routes import career_recommendations as recommendation_routes
from backend.app.main import app
from backend.app.models.recommendation import (
    AIUsageSummary,
    BeginnerProject,
    CareerDomain,
    CareerRecommendationHistoryResponse,
    CareerRecommendationItem,
    CareerRecommendationRequest,
    CareerRecommendationResponse,
    CareerScoreWeights,
    TimelinePhase,
)
from backend.app.services import career_recommendations as recommendation_service
from backend.app.services.career_catalog import CAREER_CATALOG
from backend.app.services.career_scoring import score_careers


def make_request(**overrides: object) -> CareerRecommendationRequest:
    values: dict[str, object] = {
        "degree": "Bachelor of Computer Science",
        "department": "Computer Science",
        "graduation_year": 2030,
        "technical_skills": ["Python", "SQL"],
        "programming_languages": ["Python"],
        "interests": ["automation", "backend services"],
        "preferred_domains": [CareerDomain.PYTHON_DEVELOPMENT],
        "career_goals": ["Python Developer"],
    }
    values.update(overrides)
    return CareerRecommendationRequest.model_validate(values)


class FakeSnapshot:
    def __init__(self, document_id: str, data: dict[str, object]) -> None:
        self.id = document_id
        self._data = data
        self.exists = True

    def to_dict(self) -> dict[str, object]:
        return self._data


class FakeDocumentReference:
    def __init__(self, database: "FakeFirestore", collection: str, document_id: str) -> None:
        self.database = database
        self.collection = collection
        self.document_id = document_id

    def create(self, data: dict[str, object]) -> None:
        self.database.documents[(self.collection, self.document_id)] = data

    def get(self) -> FakeSnapshot:
        data = self.database.documents.get((self.collection, self.document_id))
        return FakeSnapshot(self.document_id, data or {})


class FakeCollection:
    def __init__(self, database: "FakeFirestore", name: str) -> None:
        self.database = database
        self.name = name
        self.filters: list[tuple[str, str, object]] = []
        self.sort_field: str | None = None
        self.sort_descending = False
        self.max_results: int | None = None

    def where(self, field: str, operator: str, value: object) -> "FakeCollection":
        self.filters.append((field, operator, value))
        return self

    def order_by(
        self,
        field: str,
        *,
        direction: str = "ASCENDING",
    ) -> "FakeCollection":
        self.sort_field = field
        self.sort_descending = direction == "DESCENDING"
        return self

    def limit(self, limit: int) -> "FakeCollection":
        self.max_results = limit
        return self

    def stream(self) -> list[FakeSnapshot]:
        if self.name == "resources":
            snapshots = [
                FakeSnapshot(document_id, data)
                for document_id, data in self.database.resources
            ]
        else:
            snapshots = [
                FakeSnapshot(document_id, data)
                for (collection, document_id), data in self.database.documents.items()
                if collection == self.name
            ]
        for field, operator, value in self.filters:
            if operator != "==":
                raise AssertionError(f"Unsupported test query operator: {operator}")
            snapshots = [
                snapshot for snapshot in snapshots
                if snapshot.to_dict().get(field) == value
            ]
        if self.sort_field is not None:
            snapshots.sort(
                key=lambda snapshot: snapshot.to_dict().get(self.sort_field),
                reverse=self.sort_descending,
            )
        return snapshots[: self.max_results]

    def document(self, document_id: str) -> FakeDocumentReference:
        return FakeDocumentReference(self.database, self.name, document_id)


class FakeBatch:
    def __init__(self, database: "FakeFirestore") -> None:
        self.database = database
        self.pending: list[tuple[FakeDocumentReference, dict[str, object]]] = []

    def create(
        self,
        reference: FakeDocumentReference,
        data: dict[str, object],
    ) -> None:
        self.pending.append((reference, data))

    def commit(self) -> None:
        for reference, data in self.pending:
            reference.create(data)


class FakeFirestore:
    def __init__(self, resources: list[tuple[str, dict[str, object]]] | None = None) -> None:
        self.resources = resources or []
        self.documents: dict[tuple[str, str], dict[str, object]] = {}

    def collection(self, name: str) -> FakeCollection:
        return FakeCollection(self, name)

    def batch(self) -> FakeBatch:
        return FakeBatch(self)


def make_gemini_json(request: CareerRecommendationRequest) -> str:
    ranked = score_careers(
        request,
        CareerScoreWeights(
            interest_match=settings.career_score_weight_interest,
            technical_skill_match=settings.career_score_weight_technical_skill,
            education_match=settings.career_score_weight_education,
            career_goal_match=settings.career_score_weight_career_goal,
            aptitude_match=settings.career_score_weight_aptitude,
        ),
    )[:5]
    return json.dumps(
        {
            "recommendations": [
                {
                    "career_domain": item.profile.domain.value,
                    "fit_explanation": (
                        f"This path aligns with your supplied profile and evidence for "
                        f"{item.profile.title.lower()} opportunities."
                    ),
                    "learning_difficulty": "moderate",
                    "difficulty_explanation": (
                        "A steady study routine and hands-on practice are needed."
                    ),
                    "beginner_projects": [
                        {
                            "title": "Build a portfolio project",
                            "description": (
                                "Create a small working application, document its design, "
                                "and test the main user workflows."
                            ),
                            "skills_practiced": ["Programming fundamentals"],
                        }
                    ],
                    "preparation_timeline": [
                        {
                            "duration_weeks": 2,
                            "focus": "Foundations",
                            "milestones": ["Complete a first learning module"],
                        },
                        {
                            "duration_weeks": 3,
                            "focus": "Practice",
                            "milestones": ["Complete a guided project"],
                        },
                        {
                            "duration_weeks": 2,
                            "focus": "Portfolio",
                            "milestones": ["Publish project documentation"],
                        },
                    ],
                    "verified_resource_ids": ["verified-resource"],
                }
                for item in ranked
            ]
        }
    )


def make_api_response() -> CareerRecommendationResponse:
    careers = score_careers(
        make_request(),
        CareerScoreWeights(
            interest_match=0.35,
            technical_skill_match=0.30,
            education_match=0.15,
            career_goal_match=0.10,
            aptitude_match=0.10,
        ),
    )[:5]
    return CareerRecommendationResponse(
        recommendation_id=uuid4(),
        generated_at=datetime.now(timezone.utc),
        score_weights=CareerScoreWeights(
            interest_match=0.35,
            technical_skill_match=0.30,
            education_match=0.15,
            career_goal_match=0.10,
            aptitude_match=0.10,
        ),
        scoring_note="Compatibility indicator only, not an employment probability.",
        recommendations=[
            CareerRecommendationItem(
                career_domain=career.profile.domain,
                career_path=career.profile.title,
                compatibility_score=career.score,
                score_breakdown=career.breakdown,
                matching_skills=list(career.matching_skills),
                missing_skills=list(career.missing_skills),
                fit_explanation="The supplied profile supports this career path.",
                learning_difficulty="moderate",
                difficulty_explanation="Consistent practice will be important.",
                required_technologies=list(career.profile.technologies),
                beginner_projects=[
                    BeginnerProject(
                        title="Build a small project",
                        description="Build and test a small working application.",
                        skills_practiced=["Programming fundamentals"],
                    )
                ],
                verified_certifications=[],
                verified_learning_resources=[],
                relevant_job_roles=list(career.profile.job_roles),
                preparation_timeline_weeks=4,
                preparation_timeline=[
                    TimelinePhase(
                        duration_weeks=4,
                        focus="Career foundations",
                        milestones=["Complete one portfolio project"],
                    )
                ],
            )
            for career in careers
        ],
        usage=AIUsageSummary(
            model=settings.gemini_model,
            prompt_tokens=10,
            output_tokens=20,
            total_tokens=30,
        ),
    )


def test_scoring_is_deterministic_and_uses_configured_formula() -> None:
    request = make_request()
    weights = CareerScoreWeights(
        interest_match=0.35,
        technical_skill_match=0.30,
        education_match=0.15,
        career_goal_match=0.10,
        aptitude_match=0.10,
    )

    first = score_careers(request, weights)
    second = score_careers(request, weights)

    assert {item.profile.domain for item in first} == set(CareerDomain)
    assert first == second
    assert first[0].profile.domain is CareerDomain.PYTHON_DEVELOPMENT
    expected_score = round(
        first[0].breakdown.interest_match * 0.35
        + first[0].breakdown.technical_skill_match * 0.30
        + first[0].breakdown.education_match * 0.15
        + first[0].breakdown.career_goal_match * 0.10
        + first[0].breakdown.aptitude_match * 0.10,
        1,
    )
    assert first[0].score == expected_score


def test_missing_aptitude_is_neutral_and_tied_scores_are_stable() -> None:
    request = make_request(
        degree="Bachelor of Fine Arts",
        department="Fine Arts",
        technical_skills=[],
        programming_languages=[],
        interests=[],
        preferred_domains=[],
        career_goals=["explore options"],
    )
    weights = CareerScoreWeights(
        interest_match=0.35,
        technical_skill_match=0.30,
        education_match=0.15,
        career_goal_match=0.10,
        aptitude_match=0.10,
    )

    scores = score_careers(request, weights)

    assert all(item.breakdown.aptitude_match == 50 for item in scores)
    assert [item.profile.career_id for item in scores] == sorted(
        profile.career_id for profile in CAREER_CATALOG
    )


def test_default_score_weights_sum_to_one_and_invalid_settings_are_rejected() -> None:
    assert sum(
        (
            settings.career_score_weight_interest,
            settings.career_score_weight_technical_skill,
            settings.career_score_weight_education,
            settings.career_score_weight_career_goal,
            settings.career_score_weight_aptitude,
        )
    ) == pytest.approx(1.0)

    with pytest.raises(ValueError, match="must sum to 1"):
        Settings(
            career_score_weight_interest=0.50,
            career_score_weight_technical_skill=0.30,
            career_score_weight_education=0.15,
            career_score_weight_career_goal=0.10,
            career_score_weight_aptitude=0.10,
        )


def test_generation_uses_verified_curated_resources_and_atomically_tracks_usage(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    request = make_request()
    database = FakeFirestore(
        [
            (
                "verified-resource",
                {
                    "isPublished": True,
                    "isVerified": True,
                    "resourceType": "certification",
                    "title": "Verified Python Certificate",
                    "provider": "Example University",
                    "url": "https://example.test/certification",
                },
            ),
            (
                "unverified-resource",
                {
                    "isPublished": True,
                    "isVerified": False,
                    "resourceType": "certification",
                    "title": "Unverified Certificate",
                    "url": "https://example.test/unverified",
                },
            ),
            (
                "unpublished-resource",
                {
                    "isPublished": False,
                    "isVerified": True,
                    "resourceType": "course",
                    "title": "Unpublished Course",
                    "url": "https://example.test/unpublished",
                },
            ),
        ]
    )
    prompt_values: list[str] = []
    model_response = SimpleNamespace(
        text=make_gemini_json(request),
        usage_metadata=SimpleNamespace(
            prompt_token_count=100,
            candidates_token_count=200,
            total_token_count=300,
        ),
    )
    def generate_content(**kwargs: object) -> SimpleNamespace:
        prompt_values.append(str(kwargs["contents"]))
        return model_response

    client = SimpleNamespace(models=SimpleNamespace(generate_content=generate_content))
    monkeypatch.setattr(recommendation_service, "get_firestore_client", lambda: database)
    monkeypatch.setattr(recommendation_service, "get_gemini_client", lambda: client)

    result = recommendation_service.generate_career_recommendation(
        uid="student-uid",
        college_id="college-1",
        request=request,
    )

    assert len(result.recommendations) == 5
    assert result.recommendations[0].career_domain is CareerDomain.PYTHON_DEVELOPMENT
    assert result.recommendations[0].verified_certifications[0].resource_id == "verified-resource"
    assert "unverified-resource" not in prompt_values[0]
    assert "unpublished-resource" not in prompt_values[0]
    assert "https://example.test/certification" not in prompt_values[0]
    assert result.usage.total_tokens == 300
    saved_recommendations = [
        data
        for (collection, _), data in database.documents.items()
        if collection == "recommendations"
    ]
    usage_events = [
        data
        for (collection, _), data in database.documents.items()
        if collection == "ai_usage"
    ]
    assert len(saved_recommendations) == 1
    assert saved_recommendations[0]["ownerUid"] == "student-uid"
    assert len(usage_events) == 1
    assert usage_events[0]["status"] == "succeeded"
    assert usage_events[0]["totalTokens"] == 300


def test_gemini_quota_failure_is_reported_and_tracked(monkeypatch: pytest.MonkeyPatch) -> None:
    database = FakeFirestore()

    def raise_quota_error(**kwargs: object) -> None:
        assert kwargs["model"] == settings.gemini_model
        raise genai_errors.APIError(429, {"message": "quota"})

    client = SimpleNamespace(models=SimpleNamespace(generate_content=raise_quota_error))
    monkeypatch.setattr(recommendation_service, "get_firestore_client", lambda: database)
    monkeypatch.setattr(recommendation_service, "get_gemini_client", lambda: client)

    with pytest.raises(HTTPException) as error:
        recommendation_service.generate_career_recommendation(
            uid="student-uid",
            college_id=None,
            request=make_request(),
        )

    assert error.value.status_code == 429
    usage_event = next(iter(database.documents.values()))
    assert usage_event["status"] == "failed"
    assert usage_event["errorCategory"] == "quota_exceeded"


def test_invalid_gemini_response_is_rejected_and_tracked(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    database = FakeFirestore()
    model_response = SimpleNamespace(
        text="not JSON",
        usage_metadata=SimpleNamespace(
            prompt_token_count=12,
            candidates_token_count=3,
            total_token_count=15,
        ),
    )
    def generate_content(**kwargs: object) -> SimpleNamespace:
        assert kwargs["model"] == settings.gemini_model
        return model_response

    client = SimpleNamespace(models=SimpleNamespace(generate_content=generate_content))
    monkeypatch.setattr(recommendation_service, "get_firestore_client", lambda: database)
    monkeypatch.setattr(recommendation_service, "get_gemini_client", lambda: client)

    with pytest.raises(HTTPException) as error:
        recommendation_service.generate_career_recommendation(
            uid="student-uid",
            college_id=None,
            request=make_request(),
        )

    assert error.value.status_code == 502
    usage_event = next(iter(database.documents.values()))
    assert usage_event["status"] == "invalid_response"
    assert usage_event["errorCategory"] == "invalid_response"
    assert usage_event["totalTokens"] == 15


def test_missing_gemini_configuration_is_reported_and_tracked(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    database = FakeFirestore()

    def missing_key() -> None:
        raise RuntimeError("GEMINI_API_KEY is missing")

    monkeypatch.setattr(recommendation_service, "get_firestore_client", lambda: database)
    monkeypatch.setattr(recommendation_service, "get_gemini_client", missing_key)

    with pytest.raises(HTTPException) as error:
        recommendation_service.generate_career_recommendation(
            uid="student-uid",
            college_id=None,
            request=make_request(),
        )

    assert error.value.status_code == 503
    usage_event = next(iter(database.documents.values()))
    assert usage_event["status"] == "failed"
    assert usage_event["errorCategory"] == "not_configured"


def test_recommendation_lookup_hides_another_users_record(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    recommendation_id = "32d60d20-3158-41cd-a1ba-a5522404421a"
    database = FakeFirestore()
    database.documents[("recommendations", recommendation_id)] = {
        "ownerUid": "different-user",
    }
    monkeypatch.setattr(recommendation_service, "get_firestore_client", lambda: database)

    with pytest.raises(HTTPException) as error:
        recommendation_service.get_user_recommendation(
            uid="student-uid",
            recommendation_id=UUID(recommendation_id),
        )

    assert error.value.status_code == 404


def test_recommendation_endpoints_require_student_and_admin_roles() -> None:
    async def request_as(role: Role, path: str, method: str) -> httpx.Response:
        app.dependency_overrides[authorization.get_current_principal] = lambda: Principal(
            uid="test-user",
            role=role,
            college_id="college-1",
            auth_version=1,
        )
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.request(method, path)

    try:
        student_cannot_view_ai_usage = asyncio.run(
            request_as(Role.STUDENT, "/api/v1/admin/ai-usage", "GET")
        )
        officer_cannot_generate_student_recommendations = asyncio.run(
            request_as(Role.PLACEMENT_OFFICER, "/api/v1/career-recommendations", "GET")
        )
    finally:
        app.dependency_overrides.pop(authorization.get_current_principal, None)

    assert student_cannot_view_ai_usage.status_code == 403
    assert officer_cannot_generate_student_recommendations.status_code == 403


def test_recommendation_and_usage_endpoints_return_structured_results(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    result = make_api_response()
    principal = [
        Principal(
            uid="student-uid",
            role=Role.STUDENT,
            college_id="college-1",
            auth_version=1,
        )
    ]
    app.dependency_overrides[authorization.get_current_principal] = lambda: principal[0]

    def create_recommendation(*, uid: str, college_id: str | None, request: object):
        assert uid == "student-uid"
        assert college_id == "college-1"
        assert isinstance(request, CareerRecommendationRequest)
        return result

    def get_history(*, uid: str, limit: int):
        assert uid == "student-uid"
        assert limit == 20
        return CareerRecommendationHistoryResponse(items=[result])

    def get_recommendation(*, uid: str, recommendation_id: UUID):
        assert uid == "student-uid"
        assert recommendation_id == result.recommendation_id
        return result

    def get_usage(*, limit: int):
        assert limit == 100
        return []

    monkeypatch.setattr(
        recommendation_routes,
        "generate_career_recommendation",
        create_recommendation,
    )
    monkeypatch.setattr(
        recommendation_routes,
        "list_user_recommendations",
        get_history,
    )
    monkeypatch.setattr(
        recommendation_routes,
        "get_user_recommendation",
        get_recommendation,
    )
    monkeypatch.setattr(
        recommendation_routes,
        "list_ai_usage",
        get_usage,
    )

    async def request_all() -> list[httpx.Response]:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            create = await client.post(
                "/api/v1/career-recommendations",
                json=make_request().model_dump(mode="json"),
            )
            history = await client.get("/api/v1/career-recommendations")
            single = await client.get(
                f"/api/v1/career-recommendations/{result.recommendation_id}"
            )
            principal[0] = Principal(
                uid="admin-uid",
                role=Role.SUPER_ADMIN,
                auth_version=1,
            )
            usage = await client.get("/api/v1/admin/ai-usage")
            return [create, history, single, usage]

    try:
        responses = asyncio.run(request_all())
    finally:
        app.dependency_overrides.pop(authorization.get_current_principal, None)

    assert [response.status_code for response in responses] == [201, 200, 200, 200]
    assert len(responses[0].json()["recommendations"]) == 5
    assert len(responses[1].json()["items"]) == 1
    assert responses[2].json()["recommendation_id"] == str(result.recommendation_id)
    assert responses[3].json() == {"items": []}
