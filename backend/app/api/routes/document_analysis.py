import logging
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from firebase_admin.exceptions import FirebaseError
from google.api_core.exceptions import GoogleAPIError
from google.auth.exceptions import GoogleAuthError

from backend.app.core.authorization import Principal, Role, require_roles
from backend.app.models.document_analysis import (
    JobDescriptionAnalysisRequest,
    JobDescriptionAnalysisResponse,
    JobDescriptionHistoryResponse,
    ResumeAnalysisRequest,
    ResumeAnalysisResponse,
)
from backend.app.services.document_analysis import (
    analyze_job_description,
    analyze_resume,
    delete_job_description,
    get_job_description,
    get_resume_analysis,
    list_job_descriptions,
)

logger = logging.getLogger(__name__)
router = APIRouter(tags=["document analysis"])
_STUDENT = Annotated[Principal, Depends(require_roles(Role.STUDENT))]
_SERVICE_ERRORS = (
    FirebaseError,
    GoogleAPIError,
    GoogleAuthError,
    FileNotFoundError,
    ValueError,
)


@router.post(
    "/api/v1/resumes/{resume_id}/analyze",
    response_model=ResumeAnalysisResponse,
)
def post_resume_analysis(
    resume_id: UUID,
    request: ResumeAnalysisRequest,
    principal: _STUDENT,
) -> ResumeAnalysisResponse:
    try:
        return analyze_resume(
            uid=principal.uid,
            college_id=principal.college_id,
            resume_id=resume_id,
            request=request,
        )
    except HTTPException:
        raise
    except _SERVICE_ERRORS as error:
        logger.exception("Could not analyze resume %s for user %s", resume_id, principal.uid)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Resume analysis services are temporarily unavailable.",
        ) from error


@router.get(
    "/api/v1/resumes/{resume_id}/analysis",
    response_model=ResumeAnalysisResponse,
)
def get_resume_analysis_result(
    resume_id: UUID,
    principal: _STUDENT,
) -> ResumeAnalysisResponse:
    try:
        return get_resume_analysis(uid=principal.uid, resume_id=resume_id)
    except HTTPException:
        raise
    except _SERVICE_ERRORS as error:
        logger.exception("Could not read resume analysis %s for user %s", resume_id, principal.uid)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Resume analysis is temporarily unavailable.",
        ) from error


@router.post(
    "/api/v1/job-descriptions/analyze",
    response_model=JobDescriptionAnalysisResponse,
    status_code=status.HTTP_201_CREATED,
)
def post_job_description_analysis(
    request: JobDescriptionAnalysisRequest,
    principal: _STUDENT,
) -> JobDescriptionAnalysisResponse:
    try:
        return analyze_job_description(
            uid=principal.uid,
            college_id=principal.college_id,
            request=request,
        )
    except HTTPException:
        raise
    except _SERVICE_ERRORS as error:
        logger.exception("Could not analyze a job description for user %s", principal.uid)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Job description analysis is temporarily unavailable.",
        ) from error


@router.get(
    "/api/v1/job-descriptions",
    response_model=JobDescriptionHistoryResponse,
)
def get_job_description_history(
    principal: _STUDENT,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
) -> JobDescriptionHistoryResponse:
    try:
        return list_job_descriptions(uid=principal.uid, limit=limit)
    except _SERVICE_ERRORS as error:
        logger.exception("Could not list job descriptions for user %s", principal.uid)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Job description history is temporarily unavailable.",
        ) from error


@router.get(
    "/api/v1/job-descriptions/{analysis_id}",
    response_model=JobDescriptionAnalysisResponse,
)
def get_job_description_analysis(
    analysis_id: UUID,
    principal: _STUDENT,
) -> JobDescriptionAnalysisResponse:
    try:
        return get_job_description(uid=principal.uid, analysis_id=analysis_id)
    except HTTPException:
        raise
    except _SERVICE_ERRORS as error:
        logger.exception(
            "Could not read job description %s for user %s",
            analysis_id,
            principal.uid,
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Job description analysis is temporarily unavailable.",
        ) from error


@router.delete(
    "/api/v1/job-descriptions/{analysis_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def remove_job_description_analysis(
    analysis_id: UUID,
    principal: _STUDENT,
) -> None:
    try:
        delete_job_description(uid=principal.uid, analysis_id=analysis_id)
    except HTTPException:
        raise
    except _SERVICE_ERRORS as error:
        logger.exception(
            "Could not delete job description %s for user %s",
            analysis_id,
            principal.uid,
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Job description could not be deleted.",
        ) from error
