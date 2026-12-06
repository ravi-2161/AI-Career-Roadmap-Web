import logging
from datetime import datetime
from typing import Annotated, Any

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import Response
from firebase_admin.exceptions import FirebaseError
from google.api_core.exceptions import GoogleAPIError
from google.auth.exceptions import GoogleAuthError
from pydantic import BaseModel

from backend.app.core.authorization import Principal, Role, require_roles
from backend.app.services.document_processing import validate_resume_file
from backend.app.services.storage import (
    ALLOWED_DOCUMENT_TYPES,
    MAX_DOCUMENT_SIZE,
    delete_user_resume,
    download_user_resume,
    list_user_resumes,
    store_user_resume,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/resumes", tags=["resumes"])


class ResumeResponse(BaseModel):
    id: str
    ownerUid: str
    originalName: str
    contentType: str
    size: int
    createdAt: datetime | None = None


class ResumeListResponse(BaseModel):
    items: list[ResumeResponse]


@router.get("", response_model=ResumeListResponse)
def get_resumes(
    principal: Annotated[Principal, Depends(require_roles(Role.STUDENT))],
) -> dict[str, Any]:
    try:
        return {"items": list_user_resumes(principal.uid)}
    except (FirebaseError, GoogleAPIError, GoogleAuthError, FileNotFoundError) as error:
        logger.exception("Could not list resumes for user %s", principal.uid)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Resume storage is temporarily unavailable.",
        ) from error


@router.post("", response_model=ResumeResponse, status_code=status.HTTP_201_CREATED)
async def upload_resume(
    file: Annotated[UploadFile, File()],
    principal: Annotated[Principal, Depends(require_roles(Role.STUDENT))],
) -> dict[str, Any]:
    extension = file.filename.rsplit(".", 1)[-1].lower() if file.filename and "." in file.filename else ""
    expected_type = ALLOWED_DOCUMENT_TYPES.get(f".{extension}")
    if not expected_type or file.content_type != expected_type:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Upload a PDF or DOCX resume with a matching content type.",
        )
    try:
        content = await file.read(MAX_DOCUMENT_SIZE + 1)
        if len(content) > MAX_DOCUMENT_SIZE:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="Resume must be no larger than 10 MB.",
            )
        validate_resume_file(
            file.filename or "",
            file.content_type or "",
            content,
        )
        return store_user_resume(
            uid=principal.uid,
            file_name=file.filename or "resume",
            content_type=file.content_type or "",
            content=content,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(error),
        ) from error
    except (FirebaseError, GoogleAPIError, GoogleAuthError, FileNotFoundError) as error:
        logger.exception("Could not store resume for user %s", principal.uid)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Resume storage is temporarily unavailable.",
        ) from error
    finally:
        await file.close()


@router.get("/{document_id}")
def download_resume(
    document_id: str,
    principal: Annotated[Principal, Depends(require_roles(Role.STUDENT))],
) -> Response:
    try:
        content, record = download_user_resume(uid=principal.uid, document_id=document_id)
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid resume identifier.",
        ) from error
    except LookupError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume not found.",
        ) from error
    except (FirebaseError, GoogleAPIError, GoogleAuthError, FileNotFoundError) as error:
        logger.exception("Could not download resume %s for user %s", document_id, principal.uid)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Resume storage is temporarily unavailable.",
        ) from error

    return Response(
        content=content,
        media_type=record["contentType"],
        headers={
            "Content-Disposition": f'attachment; filename="{record["originalName"]}"',
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_resume(
    document_id: str,
    principal: Annotated[Principal, Depends(require_roles(Role.STUDENT))],
) -> None:
    try:
        delete_user_resume(uid=principal.uid, document_id=document_id)
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid resume identifier.",
        ) from error
    except LookupError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume not found.",
        ) from error
    except (FirebaseError, GoogleAPIError, GoogleAuthError, FileNotFoundError) as error:
        logger.exception("Could not delete resume %s for user %s", document_id, principal.uid)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Resume storage is temporarily unavailable.",
        ) from error
