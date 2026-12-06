from datetime import datetime, timedelta, timezone

from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.app.core import authorization
from backend.app.core.authorization import Principal, Role
from backend.app.api.routes.placement import router
from backend.app.services import placement as placement_service


class Snapshot:
    def __init__(self, record_id, data):
        self.id = record_id
        self._data = data
        self.exists = data is not None

    def to_dict(self):
        return self._data


class Query:
    def __init__(self, records):
        self.records = records
        self.filters = []
        self.maximum = None

    def where(self, field, operator, value):
        query = Query(self.records)
        query.filters = [*self.filters, (field, operator, value)]
        query.maximum = self.maximum
        return query

    def limit(self, value):
        query = Query(self.records)
        query.filters = list(self.filters)
        query.maximum = value
        return query

    def stream(self):
        result = []
        for record_id, record in self.records.items():
            if all(record.get(field) == value for field, _, value in self.filters):
                result.append(Snapshot(record_id, record))
        return result[: self.maximum] if self.maximum is not None else result


class Document:
    def __init__(self, records, record_id):
        self.records = records
        self.id = record_id

    def get(self):
        return Snapshot(self.id, self.records.get(self.id))


class Batch:
    def __init__(self):
        self.writes = []

    def create(self, reference, data):
        self.writes.append((reference, data))

    def commit(self):
        for reference, data in self.writes:
            reference.records[reference.id] = data


class Collection(Query):
    def __init__(self, records, database):
        super().__init__(records)
        self.database = database

    def document(self, record_id=None):
        if record_id is None:
            record_id = self.database.next_id()
        return Document(self.records, record_id)


class FakeFirestore:
    def __init__(self):
        self._counter = 0
        self.records = {
            "users": {
                "student-a": {
                    "role": "student",
                    "collegeId": "college-a",
                    "displayName": "Student A",
                    "email": "a@example.edu",
                },
                "student-b": {
                    "role": "student",
                    "collegeId": "college-b",
                    "displayName": "Student B",
                    "email": "b@example.edu",
                },
            },
            "student_profiles": {
                "student-a": {
                    "ownerUid": "student-a",
                    "collegeId": "college-a",
                    "department": "Computing",
                    "graduationYear": 2026,
                    "interests": "AI, systems",
                    "fullName": "Student A",
                },
                "student-b": {
                    "ownerUid": "student-b",
                    "collegeId": "college-b",
                    "department": "Business",
                    "graduationYear": 2027,
                    "fullName": "Student B",
                },
            },
            "recommendations": {
                "recommendation-a": {
                    "ownerUid": "student-a",
                    "collegeId": "college-a",
                    "generatedAt": "2026-01-01T00:00:00+00:00",
                    "recommendations": [
                        {
                            "career_domain": "Software Development",
                            "matching_skills": ["Python"],
                            "missing_skills": ["Testing"],
                        }
                    ],
                },
                "recommendation-b": {
                    "ownerUid": "student-b",
                    "collegeId": "college-b",
                    "recommendations": [
                        {
                            "career_domain": "Data Analytics",
                            "matching_skills": ["Excel"],
                            "missing_skills": ["SQL"],
                        }
                    ],
                },
            },
            "roadmaps": {
                "roadmap-a": {
                    "ownerUid": "student-a",
                    "collegeId": "college-a",
                    "generatedAt": "2026-02-01T00:00:00+00:00",
                    "progress": {"percentage": 80},
                }
            },
            "resumes": {
                "resume-a": {
                    "ownerUid": "student-a",
                    "collegeId": "college-a",
                    "analysis": {"resume_id": "resume-a"},
                }
            },
            "interviews": {
                "interview-a": {
                    "ownerUid": "student-a",
                    "collegeId": "college-a",
                    "report": {"overall_score": 70},
                }
            },
        }

    def collection(self, name):
        return Collection(self.records.setdefault(name, {}), self)

    def batch(self):
        return Batch()

    def next_id(self):
        self._counter += 1
        return f"generated-{self._counter}"


def officer_principal():
    return Principal(
        uid="officer",
        role=Role.PLACEMENT_OFFICER,
        college_id="college-a",
        auth_version=1,
    )


def student_principal():
    return Principal(
        uid="student-a",
        role=Role.STUDENT,
        college_id="college-a",
        auth_version=1,
    )


def test_officer_directory_is_scoped_to_claimed_college(monkeypatch):
    database = FakeFirestore()
    monkeypatch.setattr(placement_service, "get_firestore_client", lambda: database)
    app = FastAPI()
    app.include_router(router)
    app.dependency_overrides[authorization.get_current_principal] = officer_principal
    client = TestClient(app)

    response = client.get("/api/v1/placement/students")

    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 1
    assert [student["uid"] for student in body["items"]] == ["student-a"]
    assert body["items"][0]["department"] == "Computing"
    assert body["items"][0]["readiness_score"] == 65


def test_officer_cannot_override_college_or_read_other_college_student(monkeypatch):
    database = FakeFirestore()
    monkeypatch.setattr(placement_service, "get_firestore_client", lambda: database)
    app = FastAPI()
    app.include_router(router)
    app.dependency_overrides[authorization.get_current_principal] = officer_principal
    client = TestClient(app)

    cross_college_list = client.get("/api/v1/placement/students?college_id=college-b")
    cross_college_detail = client.get("/api/v1/placement/students/student-b")

    assert cross_college_list.status_code == 403
    assert cross_college_detail.status_code == 404


def test_officer_does_not_receive_a_profile_from_a_different_college(monkeypatch):
    database = FakeFirestore()
    database.records["student_profiles"]["student-a"]["collegeId"] = "college-b"
    database.records["student_profiles"]["student-a"]["fullName"] = "Private Other-College Name"
    monkeypatch.setattr(placement_service, "get_firestore_client", lambda: database)
    app = FastAPI()
    app.include_router(router)
    app.dependency_overrides[authorization.get_current_principal] = officer_principal
    client = TestClient(app)

    response = client.get("/api/v1/placement/students")

    assert response.status_code == 200
    student = response.json()["items"][0]
    assert student["full_name"] == "Student A"
    assert student["interests"] == []


def test_report_exports_support_csv_xlsx_and_pdf(monkeypatch):
    database = FakeFirestore()
    monkeypatch.setattr(placement_service, "get_firestore_client", lambda: database)

    for export_format, expected_type in (
        ("csv", "text/csv"),
        ("xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
        ("pdf", "application/pdf"),
    ):
        content, media_type, filename = placement_service.export_report(
            report_type="readiness",
            principal=officer_principal(),
            export_format=export_format,
        )
        assert content
        assert media_type.startswith(expected_type)
        assert filename == f"readiness.{export_format}"
    assert placement_service._export_value("=HYPERLINK(\"https://example.invalid\")").startswith("'=")


def test_student_only_sees_published_drives_for_their_college(monkeypatch):
    database = FakeFirestore()
    database.records["placement_drives"] = {
        "drive-a": {
            "collegeId": "college-a",
            "companyName": "Example A",
            "roleTitle": "Junior Engineer",
            "status": "published",
            "applicationDeadline": (datetime.now(timezone.utc) + timedelta(days=5)).isoformat(),
            "eligibility": {"department_ids": ["Computing"], "graduation_years": [2026]},
        },
        "drive-b": {
            "collegeId": "college-b",
            "companyName": "Example B",
            "roleTitle": "Analyst",
            "status": "published",
            "applicationDeadline": (datetime.now(timezone.utc) + timedelta(days=5)).isoformat(),
        },
        "drive-draft": {"collegeId": "college-a", "status": "draft"},
    }
    monkeypatch.setattr(placement_service, "get_firestore_client", lambda: database)
    app = FastAPI()
    app.include_router(router)
    app.dependency_overrides[authorization.get_current_principal] = student_principal
    client = TestClient(app)

    response = client.get("/api/v1/placement/student/drives")
    cross_college_application = client.post(
        "/api/v1/placement/student/drives/drive-b/applications",
        json={},
    )

    assert response.status_code == 200
    assert [drive["drive_id"] for drive in response.json()] == ["drive-a"]
    assert response.json()[0]["eligible"] is True
    assert cross_college_application.status_code == 404


def test_student_drive_eligibility_checks_profile_and_each_criteria(monkeypatch):
    database = FakeFirestore()
    database.records["placement_drives"] = {
        "drive-a": {
            "collegeId": "college-a",
            "status": "published",
            "applicationDeadline": (datetime.now(timezone.utc) + timedelta(days=5)).isoformat(),
            "eligibility": {},
        }
    }
    monkeypatch.setattr(placement_service, "get_firestore_client", lambda: database)

    scenarios = [
        ({"department_ids": ["Business"]}, "department"),
        ({"graduation_years": [2027]}, "graduation year"),
        ({"minimum_readiness_score": 100}, "readiness"),
        ({"required_skills": ["Rust"]}, "required skills"),
    ]
    for criteria, expected_message in scenarios:
        database.records["placement_drives"]["drive-a"]["eligibility"] = criteria
        result = placement_service.list_student_drives(principal=student_principal())[0]
        assert result["eligible"] is False
        assert any(expected_message in reason.lower() for reason in result["eligibility_reasons"])

    database.records["placement_drives"]["drive-a"]["eligibility"] = {}
    database.records["placement_drives"]["drive-a"]["applicationDeadline"] = (
        datetime.now(timezone.utc) - timedelta(days=1)
    ).isoformat()
    expired = placement_service.list_student_drives(principal=student_principal())[0]
    assert any("deadline" in reason.lower() for reason in expired["eligibility_reasons"])

    database.records["placement_drives"]["drive-a"]["applicationDeadline"] = (
        datetime.now(timezone.utc) + timedelta(days=5)
    ).isoformat()
    database.records["student_profiles"]["student-a"]["collegeId"] = "college-b"
    unassigned = placement_service.list_student_drives(principal=student_principal())[0]
    assert any("profile" in reason.lower() for reason in unassigned["eligibility_reasons"])


def test_student_application_checks_eligibility_and_prevents_duplicates(monkeypatch):
    database = FakeFirestore()
    database.records["placement_drives"] = {
        "drive-a": {
            "collegeId": "college-a",
            "companyName": "Example A",
            "roleTitle": "Junior Engineer",
            "status": "published",
            "applicationDeadline": (datetime.now(timezone.utc) + timedelta(days=5)).isoformat(),
            "eligibility": {"graduation_years": [2027]},
        }
    }
    monkeypatch.setattr(placement_service, "get_firestore_client", lambda: database)
    app = FastAPI()
    app.include_router(router)
    app.dependency_overrides[authorization.get_current_principal] = student_principal
    client = TestClient(app)

    denied = client.post("/api/v1/placement/student/drives/drive-a/applications", json={})
    database.records["placement_drives"]["drive-a"]["eligibility"] = {"graduation_years": [2026]}
    database.records["resumes"]["resume-b"] = {"ownerUid": "student-b"}
    wrong_owner_resume = client.post(
        "/api/v1/placement/student/drives/drive-a/applications",
        json={"resume_id": "resume-b"},
    )
    submitted = client.post(
        "/api/v1/placement/student/drives/drive-a/applications",
        json={"resume_id": "resume-a"},
    )
    duplicate = client.post("/api/v1/placement/student/drives/drive-a/applications", json={})

    assert denied.status_code == 403
    assert "graduation year" in denied.json()["detail"]
    assert wrong_owner_resume.status_code == 404
    assert submitted.status_code == 201
    assert submitted.json()["status"] == "submitted"
    assert duplicate.status_code == 409
    assert len(database.records["applications"]) == 1


def test_student_cannot_access_staff_student_directory(monkeypatch):
    database = FakeFirestore()
    monkeypatch.setattr(placement_service, "get_firestore_client", lambda: database)
    app = FastAPI()
    app.include_router(router)
    app.dependency_overrides[authorization.get_current_principal] = student_principal

    response = TestClient(app).get("/api/v1/placement/students")

    assert response.status_code == 403

    app.dependency_overrides[authorization.get_current_principal] = officer_principal
    officer_client = TestClient(app)
    assert officer_client.get("/api/v1/placement/student/drives").status_code == 403
