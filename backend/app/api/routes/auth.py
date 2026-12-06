import logging
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from firebase_admin.exceptions import FirebaseError
from google.api_core.exceptions import GoogleAPIError
from google.auth.exceptions import GoogleAuthError
from pydantic import BaseModel, ConfigDict, Field, model_validator

from backend.app.core.authorization import (
    Principal,
    Role,
    VerifiedIdentity,
    get_current_principal,
    get_verified_identity,
    require_roles,
)
from backend.app.services.auth import assign_user_role, provision_authenticated_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1", tags=["authentication"])


class AuthenticatedUserResponse(BaseModel):
    uid: str
    email: str | None
    displayName: str | None
    photoURL: str | None
    role: Role
    collegeId: str | None
    authVersion: int


class RoleAssignmentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: Role
    collegeId: str | None = Field(default=None, min_length=1, max_length=128)

    @model_validator(mode="after")
    def validate_role_college(self) -> "RoleAssignmentRequest":
        if self.role is Role.PLACEMENT_OFFICER and not self.collegeId:
            raise ValueError("Placement officers must be assigned to a college.")
        if self.role is Role.SUPER_ADMIN and self.collegeId is not None:
            raise ValueError("Super admins cannot be assigned to a college.")
        return self


class RoleAssignmentResponse(BaseModel):
    uid: str
    role: Role
    collegeId: str | None
    authVersion: int


@router.post("/auth/provision", response_model=AuthenticatedUserResponse)
def provision_user(
    identity: VerifiedIdentity = Depends(get_verified_identity),
) -> dict[str, Any]:
    try:
        return provision_authenticated_user(identity)
    except (FirebaseError, GoogleAPIError, GoogleAuthError, FileNotFoundError) as error:
        logger.exception("Could not provision Firebase user %s", identity.uid)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Account provisioning is temporarily unavailable.",
        ) from error


@router.get("/auth/me", response_model=AuthenticatedUserResponse)
def get_authenticated_user(
    principal: Principal = Depends(get_current_principal),
) -> dict[str, Any]:
    return {
        "uid": principal.uid,
        "email": principal.email,
        "displayName": principal.display_name,
        "photoURL": principal.photo_url,
        "role": principal.role,
        "collegeId": principal.college_id,
        "authVersion": principal.auth_version,
    }


@router.put(
    "/admin/users/{target_uid}/role",
    response_model=RoleAssignmentResponse,
    dependencies=[Depends(require_roles(Role.SUPER_ADMIN))],
)
def update_user_role(
    target_uid: str,
    payload: RoleAssignmentRequest,
    actor: Principal = Depends(get_current_principal),
) -> dict[str, Any]:
    try:
        return assign_user_role(
            actor=actor,
            target_uid=target_uid,
            role=payload.role,
            college_id=payload.collegeId,
        )
    except (FirebaseError, GoogleAPIError, GoogleAuthError, FileNotFoundError) as error:
        logger.exception("Could not update role for Firebase user %s", target_uid)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Role management is temporarily unavailable.",
        ) from error
