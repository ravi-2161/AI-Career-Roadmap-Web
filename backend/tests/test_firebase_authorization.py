from http import HTTPStatus
from types import SimpleNamespace

import pytest
from fastapi import HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials
from firebase_admin import auth as firebase_auth

from backend.app.core import authorization
from backend.app.core.authorization import Principal, Role, VerifiedIdentity
from backend.app.services import auth as auth_service
from backend.app.services import storage as storage_service


class Snapshot:
    def __init__(self, data: dict, exists: bool = True) -> None:
        self._data = data
        self.exists = exists
        self.id = ""

    def to_dict(self) -> dict:
        return self._data


class DocumentReference:
    def __init__(self, snapshot: Snapshot, document_id: str = "") -> None:
        self.snapshot = snapshot
        self.snapshot.id = document_id
        self.writes = []

    def get(self) -> Snapshot:
        return self.snapshot

    def set(self, data: dict, **kwargs: object) -> None:
        self.writes.append((data, kwargs))


class CollectionReference:
    def __init__(self, document: DocumentReference) -> None:
        self.document_reference = document

    def document(self, _document_id: str) -> DocumentReference:
        self.document_reference.snapshot.id = _document_id
        return self.document_reference


class FirestoreClient:
    def __init__(self, document: DocumentReference) -> None:
        self.document_reference = document

    def collection(self, collection_name: str) -> CollectionReference:
        if collection_name not in {"users", "resumes"}:
            raise AssertionError(f"Unexpected collection: {collection_name}")
        return CollectionReference(self.document_reference)


def test_missing_bearer_token_is_rejected() -> None:
    with pytest.raises(HTTPException) as error:
        authorization.get_verified_identity(None)

    assert error.value.status_code == status.HTTP_401_UNAUTHORIZED


def test_invalid_firebase_token_is_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    def reject_token(token: str, *, app: object, check_revoked: bool) -> dict:
        assert token == "invalid"
        assert app is not None
        assert check_revoked
        raise firebase_auth.InvalidIdTokenError("invalid token")

    monkeypatch.setattr(authorization.auth, "verify_id_token", reject_token)
    credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials="invalid")

    with pytest.raises(HTTPException) as error:
        authorization.get_verified_identity(credentials)

    assert error.value.status_code == status.HTTP_401_UNAUTHORIZED


def test_stale_authorization_version_is_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    document = DocumentReference(
        Snapshot({"role": "student", "authVersion": 3, "collegeId": None})
    )
    monkeypatch.setattr(
        authorization,
        "get_firestore_client",
        lambda: FirestoreClient(document),
    )
    identity = VerifiedIdentity(
        uid="student-uid",
        email="student@example.test",
        claims={"role": "student", "auth_version": 2},
    )

    with pytest.raises(HTTPException) as error:
        authorization.get_current_principal(identity)

    assert error.value.status_code == status.HTTP_401_UNAUTHORIZED


def test_role_dependency_rejects_student_from_admin_route() -> None:
    principal = Principal(
        uid="student-uid",
        role=Role.STUDENT,
        auth_version=1,
    )
    require_admin = authorization.require_roles(Role.SUPER_ADMIN)

    with pytest.raises(HTTPException) as error:
        require_admin(principal)

    assert error.value.status_code == status.HTTP_403_FORBIDDEN


def test_provisioning_does_not_overwrite_newer_admin_role(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    document = DocumentReference(
        Snapshot(
            {
                "uid": "student-uid",
                "role": "super_admin",
                "authVersion": 4,
                "collegeId": None,
            }
        )
    )
    monkeypatch.setattr(auth_service, "get_firebase_app", lambda: object())
    def get_user(uid: str, *, app: object) -> SimpleNamespace:
        assert uid == "student-uid"
        assert app is not None
        return SimpleNamespace(
            custom_claims={"role": "student", "auth_version": 3},
            email="student@example.test",
            display_name="Student",
            photo_url=None,
        )

    monkeypatch.setattr(auth_service.firebase_auth, "get_user", get_user)
    monkeypatch.setattr(
        auth_service,
        "get_firestore_client",
        lambda: FirestoreClient(document),
    )

    with pytest.raises(HTTPException) as error:
        auth_service.provision_authenticated_user(
            VerifiedIdentity(
                uid="student-uid",
                email="student@example.test",
                claims={},
            )
        )

    assert error.value.status_code == status.HTTP_409_CONFLICT
    assert document.writes == []


def test_super_admin_cannot_be_assigned_to_a_college() -> None:
    with pytest.raises(HTTPException) as error:
        auth_service._validate_role_assignment(Role.SUPER_ADMIN, "college-1")

    assert error.value.status_code == HTTPStatus.UNPROCESSABLE_ENTITY


def test_resume_download_hides_another_users_file(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    resume_id = "32d60d20-3158-41cd-a1ba-a5522404421a"
    document = DocumentReference(
        Snapshot(
            {
                "ownerUid": "owner-uid",
                "storagePath": f"users/owner-uid/documents/{resume_id}",
                "contentType": "application/pdf",
            }
        )
    )
    monkeypatch.setattr(
        storage_service,
        "get_firestore_client",
        lambda: FirestoreClient(document),
    )
    def reject_storage_access():
        pytest.fail("A non-owner must not read the Storage object.")

    monkeypatch.setattr(storage_service, "get_storage_bucket", reject_storage_access)

    with pytest.raises(LookupError):
        storage_service.download_user_resume(uid="other-uid", document_id=resume_id)
