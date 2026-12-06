from dataclasses import dataclass
from enum import Enum
from typing import Callable

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from firebase_admin import auth
from firebase_admin.exceptions import FirebaseError
from google.api_core.exceptions import GoogleAPIError
from google.auth.exceptions import GoogleAuthError
from pydantic import BaseModel

from backend.app.core.firebase import get_firebase_app, get_firestore_client

bearer_scheme = HTTPBearer(auto_error=False)


class Role(str, Enum):
    STUDENT = "student"
    PLACEMENT_OFFICER = "placement_officer"
    SUPER_ADMIN = "super_admin"


@dataclass(frozen=True)
class VerifiedIdentity:
    uid: str
    email: str | None
    claims: dict


class Principal(BaseModel):
    uid: str
    email: str | None = None
    display_name: str | None = None
    photo_url: str | None = None
    role: Role
    college_id: str | None = None
    auth_version: int


def get_verified_identity(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> VerifiedIdentity:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="A Firebase ID token is required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        claims = auth.verify_id_token(
            credentials.credentials,
            app=get_firebase_app(),
            check_revoked=True,
        )
    except (
        auth.InvalidIdTokenError,
        auth.ExpiredIdTokenError,
        auth.RevokedIdTokenError,
        auth.UserNotFoundError,
    ) as error:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="The Firebase ID token is invalid or expired.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from error
    except (
        auth.CertificateFetchError,
        FirebaseError,
        GoogleAPIError,
        GoogleAuthError,
        FileNotFoundError,
        ValueError,
    ) as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Firebase authentication is temporarily unavailable.",
        ) from error

    uid = claims.get("uid")
    if not isinstance(uid, str) or not uid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="The Firebase ID token has no user identifier.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return VerifiedIdentity(uid=uid, email=claims.get("email"), claims=claims)


def get_current_principal(
    identity: VerifiedIdentity = Depends(get_verified_identity),
) -> Principal:
    claims = identity.claims
    raw_role = claims.get("role")
    auth_version = claims.get("auth_version")
    college_id = claims.get("college_id")

    try:
        role = Role(raw_role)
    except (TypeError, ValueError) as error:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="The account has no authorized role. Contact your administrator.",
        ) from error

    if not isinstance(auth_version, int) or isinstance(auth_version, bool) or auth_version < 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="The account permissions changed. Sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if role is Role.PLACEMENT_OFFICER and (not isinstance(college_id, str) or not college_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Placement officer access requires an assigned college.",
        )

    try:
        user_snapshot = get_firestore_client().collection("users").document(identity.uid).get()
    except (GoogleAPIError, GoogleAuthError, FileNotFoundError) as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="User authorization data is temporarily unavailable.",
        ) from error
    if not user_snapshot.exists:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="The account is not provisioned. Sign in again to initialize it.",
        )

    user_data = user_snapshot.to_dict() or {}
    if (
        user_data.get("role") != role.value
        or user_data.get("authVersion") != auth_version
        or user_data.get("collegeId") != college_id
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="The account permissions changed. Refresh your sign-in.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return Principal(
        uid=identity.uid,
        email=identity.email,
        display_name=user_data.get("displayName"),
        photo_url=user_data.get("photoURL"),
        role=role,
        college_id=college_id,
        auth_version=auth_version,
    )


def require_roles(*roles: Role) -> Callable:
    allowed_roles = frozenset(roles)

    def role_dependency(
        principal: Principal = Depends(get_current_principal),
    ) -> Principal:
        if principal.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account is not authorized to perform this action.",
            )
        return principal

    return role_dependency


def require_college_access(principal: Principal, college_id: str) -> None:
    if principal.role is Role.SUPER_ADMIN:
        return
    if (
        principal.role is not Role.PLACEMENT_OFFICER
        or principal.college_id != college_id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access this college.",
        )
