import logging
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from firebase_admin.exceptions import FirebaseError
from google.api_core.exceptions import GoogleAPIError
from google.auth.exceptions import GoogleAuthError

from backend.app.core.authorization import Principal, Role, require_roles
from backend.app.models.roadmap import (
    RoadmapGenerationRequest,
    RoadmapHistoryResponse,
    RoadmapProgressUpdate,
    RoadmapRegenerationRequest,
    RoadmapResponse,
)
from backend.app.models.skill_gap import SkillGapAnalysisResponse, SkillGapRequest
from backend.app.services.roadmaps import (
    create_roadmap,
    get_user_roadmap,
    list_user_roadmaps,
    regenerate_user_roadmap,
    update_roadmap_progress,
)
from backend.app.services.skill_gap import analyze_skill_gap

logger = logging.getLogger(__name__)
router = APIRouter(tags=["learning roadmaps"])
_STUDENT = Annotated[Principal, Depends(require_roles(Role.STUDENT))]
_FIREBASE_ERRORS = (
    FirebaseError,
    GoogleAPIError,
    GoogleAuthError,
    FileNotFoundError,
    ValueError,
)


@router.post(
    "/api/v1/skill-gaps/analyze",
    response_model=SkillGapAnalysisResponse,
)
def post_skill_gap_analysis(
    request: SkillGapRequest,
    principal: _STUDENT,
) -> SkillGapAnalysisResponse:
    logger.info("Analyzing skill gaps for user %s", principal.uid)
    return analyze_skill_gap(request)


@router.post(
    "/api/v1/roadmaps",
    response_model=RoadmapResponse,
    status_code=status.HTTP_201_CREATED,
)
def post_roadmap(
    request: RoadmapGenerationRequest,
    principal: _STUDENT,
) -> RoadmapResponse:
    try:
        return create_roadmap(
            uid=principal.uid,
            college_id=principal.college_id,
            request=request,
        )
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not generate roadmap for user %s", principal.uid)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Roadmap services are temporarily unavailable.",
        ) from error


@router.get(
    "/api/v1/roadmaps",
    response_model=RoadmapHistoryResponse,
)
def get_roadmaps(
    principal: _STUDENT,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
) -> RoadmapHistoryResponse:
    try:
        return list_user_roadmaps(uid=principal.uid, limit=limit)
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not list roadmaps for user %s", principal.uid)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Roadmap history is temporarily unavailable.",
        ) from error


@router.get(
    "/api/v1/roadmaps/{roadmap_id}",
    response_model=RoadmapResponse,
)
def get_roadmap(
    roadmap_id: UUID,
    principal: _STUDENT,
) -> RoadmapResponse:
    try:
        return get_user_roadmap(uid=principal.uid, roadmap_id=str(roadmap_id))
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception(
            "Could not read roadmap %s for user %s",
            roadmap_id,
            principal.uid,
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Roadmap is temporarily unavailable.",
        ) from error


@router.patch(
    "/api/v1/roadmaps/{roadmap_id}/progress",
    response_model=RoadmapResponse,
)
def patch_roadmap_progress(
    roadmap_id: UUID,
    update: RoadmapProgressUpdate,
    principal: _STUDENT,
) -> RoadmapResponse:
    try:
        return update_roadmap_progress(
            uid=principal.uid,
            roadmap_id=str(roadmap_id),
            update=update,
        )
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception(
            "Could not update roadmap %s progress for user %s",
            roadmap_id,
            principal.uid,
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Roadmap progress is temporarily unavailable.",
        ) from error


@router.post(
    "/api/v1/roadmaps/{roadmap_id}/regenerate",
    response_model=RoadmapResponse,
    status_code=status.HTTP_201_CREATED,
)
def post_roadmap_regeneration(
    roadmap_id: UUID,
    request: RoadmapRegenerationRequest,
    principal: _STUDENT,
) -> RoadmapResponse:
    try:
        return regenerate_user_roadmap(
            uid=principal.uid,
            college_id=principal.college_id,
            roadmap_id=str(roadmap_id),
            regeneration=request,
        )
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception(
            "Could not regenerate roadmap %s for user %s",
            roadmap_id,
            principal.uid,
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Roadmap regeneration is temporarily unavailable.",
        ) from error
