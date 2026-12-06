from http import HTTPStatus
from typing import Any

import firebase_admin.auth as firebase_auth
from firebase_admin import firestore
from fastapi import HTTPException, status

from backend.app.core.authorization import Principal, Role, VerifiedIdentity
from backend.app.core.firebase import get_firebase_app, get_firestore_client
from backend.app.services.firestore import create_audit_event

_MANAGED_CLAIMS = {"role", "college_id", "auth_version"}


def _validate_role_assignment(role: Role, college_id: str | None) -> None:
    if role is Role.SUPER_ADMIN and college_id is not None:
        raise HTTPException(
            status_code=HTTPStatus.UNPROCESSABLE_ENTITY,
            detail="A super admin cannot be assigned to a single college.",
        )
    if role is Role.PLACEMENT_OFFICER and not college_id:
        raise HTTPException(
            status_code=HTTPStatus.UNPROCESSABLE_ENTITY,
            detail="A placement officer must be assigned to a college.",
        )
    if college_id:
        college = get_firestore_client().collection("colleges").document(college_id).get()
        if not college.exists:
            raise HTTPException(
                status_code=HTTPStatus.UNPROCESSABLE_ENTITY,
                detail="The requested college does not exist.",
            )


def _managed_claims(
    custom_claims: dict[str, Any] | None,
    *,
    role: Role,
    college_id: str | None,
    auth_version: int,
) -> dict[str, Any]:
    claims = dict(custom_claims or {})
    for key in _MANAGED_CLAIMS:
        claims.pop(key, None)
    claims.update({"role": role.value, "auth_version": auth_version})
    if college_id:
        claims["college_id"] = college_id
    return claims


def provision_authenticated_user(identity: VerifiedIdentity) -> dict[str, Any]:
    app = get_firebase_app()
    try:
        firebase_user = firebase_auth.get_user(identity.uid, app=app)
    except firebase_auth.UserNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Firebase account was not found.",
        ) from error

    custom_claims = dict(firebase_user.custom_claims or {})
    raw_role = custom_claims.get("role", Role.STUDENT.value)
    try:
        role = Role(raw_role)
    except (TypeError, ValueError) as error:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="The account has an unsupported role. Contact an administrator.",
        ) from error

    college_id = custom_claims.get("college_id")
    if role is Role.PLACEMENT_OFFICER and (not isinstance(college_id, str) or not college_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Placement officer access requires an administrator-assigned college.",
        )
    if role is Role.SUPER_ADMIN:
        college_id = None

    db = get_firestore_client()
    user_ref = db.collection("users").document(identity.uid)
    snapshot = user_ref.get()
    existing = snapshot.to_dict() if snapshot.exists else {}
    auth_version = custom_claims.get("auth_version", 1)
    if not isinstance(auth_version, int) or isinstance(auth_version, bool) or auth_version < 1:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="The account permission version is invalid. Contact an administrator.",
        )
    if existing and (
        existing.get("role") != role.value
        or existing.get("authVersion") != auth_version
        or existing.get("collegeId") != college_id
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Account permissions are out of sync. Contact an administrator.",
        )

    user_record = {
        "uid": identity.uid,
        "email": firebase_user.email,
        "displayName": firebase_user.display_name,
        "photoURL": firebase_user.photo_url,
        "role": role.value,
        "authVersion": auth_version,
        "updatedAt": firestore.SERVER_TIMESTAMP,
    }
    if college_id:
        user_record["collegeId"] = college_id
    elif existing.get("collegeId") is not None:
        user_record["collegeId"] = firestore.DELETE_FIELD
    if existing and existing.get("createdAt") is not None:
        user_record["createdAt"] = existing["createdAt"]
    else:
        user_record["createdAt"] = firestore.SERVER_TIMESTAMP
    user_ref.set(user_record, merge=True)

    expected_claims = _managed_claims(
        custom_claims,
        role=role,
        college_id=college_id,
        auth_version=auth_version,
    )
    if expected_claims != custom_claims:
        firebase_auth.set_custom_user_claims(identity.uid, expected_claims, app=app)

    return {
        "uid": identity.uid,
        "email": firebase_user.email,
        "displayName": firebase_user.display_name,
        "photoURL": firebase_user.photo_url,
        "role": role.value,
        "collegeId": college_id,
        "authVersion": auth_version,
    }


def assign_user_role(
    *,
    actor: Principal,
    target_uid: str,
    role: Role,
    college_id: str | None,
) -> dict[str, Any]:
    if actor.role is not Role.SUPER_ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only a super admin can manage user roles.",
        )
    if actor.uid == target_uid:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Use another super admin to change your own role.",
        )

    _validate_role_assignment(role, college_id)
    app = get_firebase_app()
    try:
        target = firebase_auth.get_user(target_uid, app=app)
    except firebase_auth.UserNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="The target Firebase user does not exist.",
        ) from error

    db = get_firestore_client()
    user_ref = db.collection("users").document(target_uid)
    snapshot = user_ref.get()
    if not snapshot.exists:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The target account must sign in once before its role can be managed.",
        )
    before = snapshot.to_dict() or {}
    auth_version = before.get("authVersion")
    if not isinstance(auth_version, int) or isinstance(auth_version, bool) or auth_version < 1:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The target account has not completed secure provisioning.",
        )
    claim_version = (target.custom_claims or {}).get("auth_version")
    if not isinstance(claim_version, int) or isinstance(claim_version, bool) or claim_version < 0:
        claim_version = 0
    new_version = max(auth_version, claim_version) + 1
    after = {
        "role": role.value,
        "collegeId": college_id,
        "authVersion": new_version,
    }
    batch = db.batch()
    batch.update(
        user_ref,
        {**after, "updatedAt": firestore.SERVER_TIMESTAMP},
    )
    audit_ref = db.collection("audit_logs").document()
    batch.create(
        audit_ref,
        {
            "actorUid": actor.uid,
            "action": "user.role.updated",
            "targetUid": target_uid,
            "before": {
                "role": before.get("role"),
                "collegeId": before.get("collegeId"),
                "authVersion": auth_version,
            },
            "after": after,
            "createdAt": firestore.SERVER_TIMESTAMP,
        },
    )
    batch.commit()

    custom_claims = _managed_claims(
        target.custom_claims,
        role=role,
        college_id=college_id,
        auth_version=new_version,
    )
    firebase_auth.set_custom_user_claims(target_uid, custom_claims, app=app)
    firebase_auth.revoke_refresh_tokens(target_uid, app=app)

    return {
        "uid": target_uid,
        "role": role.value,
        "collegeId": college_id,
        "authVersion": new_version,
    }


def bootstrap_super_admin(uid: str) -> None:
    app = get_firebase_app()
    try:
        user = firebase_auth.get_user(uid, app=app)
    except firebase_auth.UserNotFoundError as error:
        raise ValueError(f"Firebase user {uid} does not exist.") from error

    db = get_firestore_client()
    user_ref = db.collection("users").document(uid)
    snapshot = user_ref.get()
    previous = snapshot.to_dict() if snapshot.exists else {}
    current_versions = [
        value
        for value in (
            (user.custom_claims or {}).get("auth_version"),
            previous.get("authVersion"),
        )
        if isinstance(value, int) and not isinstance(value, bool) and value >= 0
    ]
    version = max(current_versions, default=0) + 1
    user_record = {
        "uid": uid,
        "email": user.email,
        "displayName": user.display_name,
        "photoURL": user.photo_url,
        "role": Role.SUPER_ADMIN.value,
        "authVersion": version,
        "createdAt": previous.get("createdAt", firestore.SERVER_TIMESTAMP),
        "updatedAt": firestore.SERVER_TIMESTAMP,
    }
    if previous.get("collegeId") is not None:
        user_record["collegeId"] = firestore.DELETE_FIELD
    user_ref.set(user_record, merge=True)
    claims = _managed_claims(
        user.custom_claims,
        role=Role.SUPER_ADMIN,
        college_id=None,
        auth_version=version,
    )
    firebase_auth.set_custom_user_claims(uid, claims, app=app)
    firebase_auth.revoke_refresh_tokens(uid, app=app)
    create_audit_event(
        actor_uid="bootstrap",
        action="user.role.bootstrapped",
        target_uid=uid,
        before={
            "role": previous.get("role"),
            "collegeId": previous.get("collegeId"),
        },
        after={"role": Role.SUPER_ADMIN.value, "authVersion": version},
        client=db,
    )
