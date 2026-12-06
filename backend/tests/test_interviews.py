import json
from datetime import datetime, timezone
from types import SimpleNamespace
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi import HTTPException, status
from google.genai import errors as genai_errors

from backend.app.models.interview import (
    InterviewAnswerRequest,
    GeminiInterviewReport,
    InterviewStartRequest,
)
from backend.app.services import interviews as interview_service


class Snapshot:
    def __init__(self, document_id: str, data: dict | None) -> None:
        self.id = document_id
        self._data = data
        self.exists = data is not None

    def to_dict(self) -> dict | None:
        return self._data


class DocumentReference:
    def __init__(self, database: "FakeFirestore", collection: str, document_id: str) -> None:
        self.database = database
        self.collection = collection
        self.document_id = document_id

    def get(self, transaction: object | None = None) -> Snapshot:
        return Snapshot(
            self.document_id,
            self.database.documents.get((self.collection, self.document_id)),
        )

    def create(self, data: dict) -> None:
        key = (self.collection, self.document_id)
        if key in self.database.documents:
            raise AssertionError("Document already exists.")
        self.database.documents[key] = data

    def update(self, data: dict) -> None:
        key = (self.collection, self.document_id)
        if key not in self.database.documents:
            raise AssertionError("Document does not exist.")
        self.database.documents[key].update(data)

    def delete(self) -> None:
        self.database.documents.pop((self.collection, self.document_id), None)


class Collection:
    def __init__(self, database: "FakeFirestore", name: str) -> None:
        self.database = database
        self.name = name
        self.filters: list[tuple[str, str, object]] = []
        self.limit_value: int | None = None

    def document(self, document_id: str) -> DocumentReference:
        return DocumentReference(self.database, self.name, document_id)

    def where(self, field: str, operator: str, value: object) -> "Collection":
        self.filters.append((field, operator, value))
        return self

    def order_by(self, _field: str, **_kwargs: object) -> "Collection":
        return self

    def limit(self, value: int) -> "Collection":
        self.limit_value = value
        return self

    def stream(self) -> list[Snapshot]:
        snapshots = [
            Snapshot(document_id, record)
            for (collection, document_id), record in self.database.documents.items()
            if collection == self.name
        ]
        for field, operator, value in self.filters:
            if operator != "==":
                raise AssertionError(f"Unexpected query operator: {operator}")
            snapshots = [
                item for item in snapshots
                if item.to_dict() and item.to_dict().get(field) == value
            ]
        return snapshots[: self.limit_value]


class Batch:
    def __init__(self) -> None:
        self.operations: list[tuple[str, DocumentReference, dict]] = []

    def create(self, reference: DocumentReference, data: dict) -> None:
        self.operations.append(("create", reference, data))

    def update(self, reference: DocumentReference, data: dict) -> None:
        self.operations.append(("update", reference, data))

    def commit(self) -> None:
        for operation, reference, data in self.operations:
            if operation == "create":
                reference.create(data)
            else:
                reference.update(data)


class Transaction:
    def update(self, reference: DocumentReference, data: dict) -> None:
        reference.update(data)

    def create(self, reference: DocumentReference, data: dict) -> None:
        reference.create(data)


class FakeFirestore:
    def __init__(self) -> None:
        self.documents: dict[tuple[str, str], dict] = {}

    def collection(self, name: str) -> Collection:
        return Collection(self, name)

    def batch(self) -> Batch:
        return Batch()

    def transaction(self) -> Transaction:
        return Transaction()


def questions_json() -> str:
    return json.dumps(
        {
            "questions": [
                {"prompt": "Explain Python generators and a practical use case.", "topic": "Generators"},
                {"prompt": "How would you debug a slow Python endpoint?", "topic": "Performance"},
                {"prompt": "Describe how you would test a Python service.", "topic": "Testing"},
            ]
        }
    )


def evaluation_json() -> str:
    return json.dumps(
        {
            "scores": {
                "technical_accuracy": 4,
                "clarity": 3,
                "relevance": 5,
                "problem_solving": 2,
                "communication_quality": 4,
            },
            "feedback": "Your approach is relevant; explain trade-offs more explicitly.",
            "strengths": ["You addressed the core question."],
            "improvement_suggestions": ["Describe one alternative and when you would use it."],
            "topic_needs_work": False,
        }
    )


def report_json() -> str:
    return json.dumps(
        {
            "summary": (
                "Your answers were relevant and practical, with room to explain "
                "problem-solving trade-offs in more depth."
            ),
            "strengths": ["You consistently addressed the question."],
            "improvement_roadmap": [
                {
                    "title": "Explain trade-offs",
                    "action": "Practice comparing two implementation options for each answer.",
                    "success_signal": "State a trade-off and a reasoned choice.",
                },
                {
                    "title": "Structure responses",
                    "action": "Use a short context, approach, result structure when answering.",
                    "success_signal": "Your answer has a clear sequence of steps.",
                },
            ],
        }
    )


def make_client(responses: list[str | Exception]):
    prompts: list[str] = []
    configs: list[object] = []

    def generate_content(**kwargs: object):
        prompts.append(str(kwargs["contents"]))
        configs.append(kwargs["config"])
        response = responses.pop(0)
        if isinstance(response, Exception):
            raise response
        return SimpleNamespace(
            text=response,
            usage_metadata=SimpleNamespace(
                prompt_token_count=100,
                candidates_token_count=80,
                total_token_count=180,
            ),
        )

    return (
        SimpleNamespace(models=SimpleNamespace(generate_content=generate_content)),
        prompts,
        configs,
    )


def configure_service(
    monkeypatch: pytest.MonkeyPatch,
    database: FakeFirestore,
    responses: list[str | Exception],
):
    client, prompts, configs = make_client(responses)
    monkeypatch.setattr(interview_service, "get_firestore_client", lambda: database)
    monkeypatch.setattr(interview_service, "get_gemini_client", lambda: client)
    monkeypatch.setattr(
        interview_service.firestore,
        "transactional",
        lambda function: function,
    )
    return prompts, configs


def make_start_request(**overrides: object) -> InterviewStartRequest:
    values: dict[str, object] = {
        "category": "python",
        "difficulty": "intermediate",
        "question_count": 3,
    }
    values.update(overrides)
    return InterviewStartRequest.model_validate(values)


def test_start_persists_all_questions_but_returns_only_the_first(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    database = FakeFirestore()
    prompts, configs = configure_service(monkeypatch, database, [questions_json()])

    session = interview_service.create_interview(
        uid="student-uid",
        college_id="college-1",
        request=make_start_request(),
    )

    stored = database.documents[("interviews", session.interview_id)]
    usage = next(
        record for (collection, _), record in database.documents.items()
        if collection == "ai_usage"
    )
    assert session.current_question_number == 1
    assert len(session.questions) == 1
    assert len(stored["questions"]) == 3
    assert stored["ownerUid"] == "student-uid"
    assert usage["feature"] == "mock_interview"
    assert usage["status"] == "succeeded"
    assert json.loads(prompts[0])["question_count"] == 3
    assert configs[0].response_schema is not None


def test_answer_flow_scores_dimensions_redacts_prompt_and_completes_report(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    database = FakeFirestore()
    responses = [questions_json(), evaluation_json(), evaluation_json(), evaluation_json(), report_json()]
    prompts, _configs = configure_service(monkeypatch, database, responses)
    session = interview_service.create_interview(
        uid="student-uid",
        college_id=None,
        request=make_start_request(),
    )

    for index in range(session.question_count):
        question = session.questions[session.answered_count]
        answer = (
            "I would use a generator for lazy iteration. "
            "Contact me at learner@example.test."
        )
        session = interview_service.submit_answer(
            uid="student-uid",
            college_id=None,
            interview_id=UUID(session.interview_id),
            request=InterviewAnswerRequest(
                question_id=question.question_id,
                answer=answer,
            ),
        )
        assert session.answered_count == index + 1
        if index < session.question_count - 1:
            assert session.current_question_number == index + 2
            assert len(session.questions) == index + 2

    assert "learner@example.test" not in prompts[1]
    assert "[EMAIL REDACTED]" in prompts[1]
    assert session.questions[0].answer == answer
    assert session.questions[0].evaluation.overall_score == 72
    assert session.questions[0].evaluation.weak_topics == ["Generators"]

    completed = interview_service.complete_interview(
        uid="student-uid",
        college_id=None,
        interview_id=UUID(session.interview_id),
    )

    assert completed.status == "completed"
    assert completed.report.overall_score == 72
    assert completed.report.dimension_scores["problem_solving"] == 40
    assert completed.report.weak_topics == ["Generators", "Performance", "Testing"]
    assert len(completed.report.improvement_roadmap) == 2
    assert len([
        record for (collection, _), record in database.documents.items()
        if collection == "ai_usage"
    ]) == 5


def test_get_session_hides_another_users_document(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    database = FakeFirestore()
    configure_service(monkeypatch, database, [questions_json()])
    session = interview_service.create_interview(
        uid="owner-uid",
        college_id=None,
        request=make_start_request(),
    )

    with pytest.raises(HTTPException) as error:
        interview_service.get_interview(
            uid="other-uid",
            interview_id=UUID(session.interview_id),
        )

    assert error.value.status_code == status.HTTP_404_NOT_FOUND


def test_answer_must_match_the_current_question(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    database = FakeFirestore()
    prompts, _configs = configure_service(monkeypatch, database, [questions_json()])
    session = interview_service.create_interview(
        uid="student-uid",
        college_id=None,
        request=make_start_request(),
    )

    with pytest.raises(HTTPException) as error:
        interview_service.submit_answer(
            uid="student-uid",
            college_id=None,
            interview_id=UUID(session.interview_id),
            request=InterviewAnswerRequest(
                question_id=str(uuid4()),
                answer="I would explain the design and trade-offs.",
            ),
        )

    assert error.value.status_code == status.HTTP_409_CONFLICT
    assert len(prompts) == 1
    assert len([
        record for (collection, _), record in database.documents.items()
        if collection == "ai_usage"
    ]) == 1


def test_ai_usage_is_recorded_if_session_changes_during_answer_evaluation(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    database = FakeFirestore()
    configure_service(monkeypatch, database, [questions_json(), evaluation_json()])
    session = interview_service.create_interview(
        uid="student-uid",
        college_id=None,
        request=make_start_request(),
    )
    generate = interview_service._generate_structured

    def generate_then_remove_session(**kwargs: Any) -> tuple[Any, Any, float]:
        result = generate(**kwargs)
        database.documents.pop(("interviews", session.interview_id), None)
        return result

    monkeypatch.setattr(
        interview_service,
        "_generate_structured",
        generate_then_remove_session,
    )

    with pytest.raises(HTTPException) as error:
        interview_service.submit_answer(
            uid="student-uid",
            college_id=None,
            interview_id=UUID(session.interview_id),
            request=InterviewAnswerRequest(
                question_id=session.questions[0].question_id,
                answer="I would explain the design and trade-offs.",
            ),
        )

    usage = [
        record for (collection, _), record in database.documents.items()
        if collection == "ai_usage"
    ]
    assert error.value.status_code == status.HTTP_404_NOT_FOUND
    assert [record["status"] for record in usage] == ["succeeded", "discarded"]
    assert usage[1]["errorCategory"] == "session_unavailable"


def test_concurrent_report_generation_records_discarded_ai_usage(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    database = FakeFirestore()
    responses = [questions_json(), evaluation_json(), evaluation_json(), evaluation_json(), report_json()]
    configure_service(monkeypatch, database, responses)
    session = interview_service.create_interview(
        uid="student-uid",
        college_id=None,
        request=make_start_request(),
    )
    for _ in range(session.question_count):
        question = session.questions[session.answered_count]
        session = interview_service.submit_answer(
            uid="student-uid",
            college_id=None,
            interview_id=UUID(session.interview_id),
            request=InterviewAnswerRequest(
                question_id=question.question_id,
                answer="I would explain the design and trade-offs.",
            ),
        )

    generate = interview_service._generate_structured

    def generate_and_complete_concurrently(**kwargs: Any) -> tuple[Any, Any, float]:
        result = generate(**kwargs)
        if kwargs["operation"] == "generate_report":
            record = database.documents[("interviews", session.interview_id)]
            current = interview_service._validated_session(session.interview_id, record)
            concurrent_report = interview_service._build_report(
                session=current,
                draft=GeminiInterviewReport.model_validate(json.loads(report_json())),
                completed_at=datetime.now(timezone.utc),
            )
            record["status"] = "completed"
            record["report"] = concurrent_report.model_dump(mode="json")
        return result

    monkeypatch.setattr(
        interview_service,
        "_generate_structured",
        generate_and_complete_concurrently,
    )
    completed = interview_service.complete_interview(
        uid="student-uid",
        college_id=None,
        interview_id=UUID(session.interview_id),
    )

    usage = [
        record for (collection, _), record in database.documents.items()
        if collection == "ai_usage"
    ]
    assert completed.status == "completed"
    assert usage[-1]["status"] == "discarded"
    assert usage[-1]["errorCategory"] == "already_completed"


def test_quota_failure_is_reported_and_metered(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    database = FakeFirestore()
    configure_service(
        monkeypatch,
        database,
        [genai_errors.APIError(429, {"message": "quota"})],
    )

    with pytest.raises(HTTPException) as error:
        interview_service.create_interview(
            uid="student-uid",
            college_id=None,
            request=make_start_request(),
        )

    usage = next(
        record for (collection, _), record in database.documents.items()
        if collection == "ai_usage"
    )
    assert error.value.status_code == status.HTTP_429_TOO_MANY_REQUESTS
    assert usage["status"] == "failed"
    assert usage["errorCategory"] == "quota_exceeded"


def test_interview_request_rejects_out_of_range_question_count() -> None:
    with pytest.raises(ValueError):
        make_start_request(question_count=11)

