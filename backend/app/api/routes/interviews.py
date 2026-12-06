import logging
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from firebase_admin.exceptions import FirebaseError
from google.api_core.exceptions import GoogleAPIError
from google.auth.exceptions import GoogleAuthError

from backend.app.core.authorization import Principal, Role, require_roles
from backend.app.models.interview import (
    InterviewAnswerRequest,
    InterviewHistoryResponse,
    InterviewSessionResponse,
    InterviewStartRequest,
)
from backend.app.services.interviews import (
    complete_interview,
    create_interview,
    delete_interview,
    get_interview,
    list_interviews,
    submit_answer,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/interviews", tags=["mock interviews"])
_STUDENT = Annotated[Principal, Depends(require_roles(Role.STUDENT))]
_SERVICE_ERRORS = (
    FirebaseError,
    GoogleAPIError,
    GoogleAuthError,
    FileNotFoundError,
    ValueError,
    RuntimeError,
)


@router.post(
    "",
    response_model=InterviewSessionResponse,
    status_code=status.HTTP_201_CREATED,
)
def post_interview(
    request: InterviewStartRequest,
    principal: _STUDENT,
) -> InterviewSessionResponse:
    try:
        return create_interview(
            uid=principal.uid,
            college_id=principal.college_id,
            request=request,
        )
    except HTTPException:
        raise
    except _SERVICE_ERRORS as error:
        logger.exception("Could not start mock interview for user %s", principal.uid)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Interview generation is temporarily unavailable.",
        ) from error


@router.get("", response_model=InterviewHistoryResponse)
def get_interview_history(
    principal: _STUDENT,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
) -> InterviewHistoryResponse:
    try:
        return list_interviews(uid=principal.uid, limit=limit)
    except HTTPException:
        raise
    except _SERVICE_ERRORS as error:
        logger.exception("Could not list interviews for user %s", principal.uid)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Interview history is temporarily unavailable.",
        ) from error


@router.get("/{interview_id}", response_model=InterviewSessionResponse)
def get_interview_session(
    interview_id: UUID,
    principal: _STUDENT,
) -> InterviewSessionResponse:
    try:
        return get_interview(uid=principal.uid, interview_id=interview_id)
    except HTTPException:
        raise
    except _SERVICE_ERRORS as error:
        logger.exception(
            "Could not read interview %s for user %s",
            interview_id,
            principal.uid,
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Interview session is temporarily unavailable.",
        ) from error


@router.post(
    "/{interview_id}/answers",
    response_model=InterviewSessionResponse,
)
def post_interview_answer(
    interview_id: UUID,
    request: InterviewAnswerRequest,
    principal: _STUDENT,
) -> InterviewSessionResponse:
    try:
        return submit_answer(
            uid=principal.uid,
            college_id=principal.college_id,
            interview_id=interview_id,
            request=request,
        )
    except HTTPException:
        raise
    except _SERVICE_ERRORS as error:
        logger.exception(
            "Could not evaluate interview answer for session %s and user %s",
            interview_id,
            principal.uid,
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Interview answer evaluation is temporarily unavailable.",
        ) from error


@router.post(
    "/{interview_id}/complete",
    response_model=InterviewSessionResponse,
)
def post_interview_completion(
    interview_id: UUID,
    principal: _STUDENT,
) -> InterviewSessionResponse:
    try:
        return complete_interview(
            uid=principal.uid,
            college_id=principal.college_id,
            interview_id=interview_id,
        )
    except HTTPException:
        raise
    except _SERVICE_ERRORS as error:
        logger.exception(
            "Could not generate final report for interview %s and user %s",
            interview_id,
            principal.uid,
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Interview report generation is temporarily unavailable.",
        ) from error


@router.delete("/{interview_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_interview(
    interview_id: UUID,
    principal: _STUDENT,
) -> None:
    try:
        delete_interview(uid=principal.uid, interview_id=interview_id)
    except HTTPException:
        raise
    except _SERVICE_ERRORS as error:
        logger.exception(
            "Could not delete interview %s for user %s",
            interview_id,
            principal.uid,
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Interview session could not be deleted.",
        ) from error
