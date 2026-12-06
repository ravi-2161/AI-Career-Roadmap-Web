import logging
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from firebase_admin.exceptions import FirebaseError
from google.api_core.exceptions import GoogleAPIError
from google.auth.exceptions import GoogleAuthError

from backend.app.core.authorization import Principal, Role, require_roles
from backend.app.models.recommendation import (
    AIUsageHistoryResponse,
    CareerRecommendationHistoryResponse,
    CareerRecommendationRequest,
    CareerRecommendationResponse,
)
from backend.app.services.career_recommendations import (
    generate_career_recommendation,
    get_user_recommendation,
    list_ai_usage,
    list_user_recommendations,
)

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post(
    "/api/v1/career-recommendations",
    response_model=CareerRecommendationResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["career recommendations"],
)
def create_career_recommendation(
    request: CareerRecommendationRequest,
    principal: Annotated[Principal, Depends(require_roles(Role.STUDENT))],
) -> CareerRecommendationResponse:
    try:
        return generate_career_recommendation(
            uid=principal.uid,
            college_id=principal.college_id,
            request=request,
        )
    except HTTPException:
        raise
    except (
        FirebaseError,
        GoogleAPIError,
        GoogleAuthError,
        FileNotFoundError,
        ValueError,
    ) as error:
        logger.exception("Could not generate career recommendations for user %s", principal.uid)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Career recommendation services are temporarily unavailable.",
        ) from error


@router.get(
    "/api/v1/career-recommendations",
    response_model=CareerRecommendationHistoryResponse,
    tags=["career recommendations"],
)
def get_career_recommendations(
    principal: Annotated[Principal, Depends(require_roles(Role.STUDENT))],
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
) -> CareerRecommendationHistoryResponse:
    try:
        return list_user_recommendations(uid=principal.uid, limit=limit)
    except (
        FirebaseError,
        GoogleAPIError,
        GoogleAuthError,
        FileNotFoundError,
        ValueError,
    ) as error:
        logger.exception("Could not list career recommendations for user %s", principal.uid)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Career recommendation history is temporarily unavailable.",
        ) from error


@router.get(
    "/api/v1/career-recommendations/{recommendation_id}",
    response_model=CareerRecommendationResponse,
    tags=["career recommendations"],
)
def get_career_recommendation(
    recommendation_id: UUID,
    principal: Annotated[Principal, Depends(require_roles(Role.STUDENT))],
) -> CareerRecommendationResponse:
    try:
        return get_user_recommendation(
            uid=principal.uid,
            recommendation_id=recommendation_id,
        )
    except HTTPException:
        raise
    except (
        FirebaseError,
        GoogleAPIError,
        GoogleAuthError,
        FileNotFoundError,
        ValueError,
    ) as error:
        logger.exception(
            "Could not read career recommendation %s for user %s",
            recommendation_id,
            principal.uid,
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Career recommendation is temporarily unavailable.",
        ) from error


@router.get(
    "/api/v1/admin/ai-usage",
    response_model=AIUsageHistoryResponse,
    tags=["administration"],
)
def get_ai_usage_history(
    principal: Annotated[Principal, Depends(require_roles(Role.SUPER_ADMIN))],
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
) -> AIUsageHistoryResponse:
    try:
        return AIUsageHistoryResponse(items=list_ai_usage(limit=limit))
    except (
        FirebaseError,
        GoogleAPIError,
        GoogleAuthError,
        FileNotFoundError,
        ValueError,
    ) as error:
        logger.exception("Could not list AI usage history for admin %s", principal.uid)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI usage history is temporarily unavailable.",
        ) from error
