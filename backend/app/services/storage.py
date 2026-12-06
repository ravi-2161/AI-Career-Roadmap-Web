import logging
import re
from pathlib import PureWindowsPath
from typing import Any
from uuid import UUID, uuid4

from firebase_admin import firestore
from google.api_core.exceptions import GoogleAPIError
from google.auth.exceptions import GoogleAuthError
from google.api_core.exceptions import NotFound

from backend.app.core.firebase import get_firestore_client, get_storage_bucket

logger = logging.getLogger(__name__)

MAX_DOCUMENT_SIZE = 10 * 1024 * 1024
ALLOWED_DOCUMENT_TYPES = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}


def _safe_file_name(file_name: str) -> str:
    basename = PureWindowsPath(file_name.replace("/", "\\")).name
    safe_name = re.sub(r"[^A-Za-z0-9._ -]", "_", basename).strip(" .")
    return safe_name[:120] or "resume"


def _resume_reference(document_id: str):
    try:
        normalized_id = str(UUID(document_id))
    except ValueError as error:
        raise ValueError("Invalid document identifier.") from error
    return get_firestore_client().collection("resumes").document(normalized_id)


def list_user_resumes(uid: str) -> list[dict[str, Any]]:
    snapshots = (
        get_firestore_client()
        .collection("resumes")
        .where("ownerUid", "==", uid)
        .limit(50)
        .stream()
    )
    return [{"id": snapshot.id, **(snapshot.to_dict() or {})} for snapshot in snapshots]


def store_user_resume(
    *,
    uid: str,
    file_name: str,
    content_type: str,
    content: bytes,
) -> dict[str, Any]:
    extension = PureWindowsPath(file_name.replace("/", "\\")).suffix.lower()
    expected_content_type = ALLOWED_DOCUMENT_TYPES.get(extension)
    if not expected_content_type or content_type != expected_content_type:
        raise ValueError("Upload a PDF or DOCX resume with a matching content type.")
    if not content or len(content) > MAX_DOCUMENT_SIZE:
        raise ValueError("Resume must be between 1 byte and 10 MB.")

    document_id = str(uuid4())
    storage_path = f"users/{uid}/documents/{document_id}"
    safe_name = _safe_file_name(file_name)
    bucket = get_storage_bucket()
    blob = bucket.blob(storage_path)
    blob.metadata = {
        "ownerUid": uid,
        "documentId": document_id,
        "originalName": safe_name,
    }
    blob.upload_from_string(
        content,
        content_type=expected_content_type,
        if_generation_match=0,
    )

    record = {
        "ownerUid": uid,
        "storagePath": storage_path,
        "originalName": safe_name,
        "contentType": expected_content_type,
        "size": len(content),
        "createdAt": firestore.SERVER_TIMESTAMP,
    }
    try:
        get_firestore_client().collection("resumes").document(document_id).create(record)
    except (GoogleAPIError, GoogleAuthError):
        try:
            blob.delete()
        except (GoogleAPIError, GoogleAuthError):
            logger.exception(
                "Could not remove orphaned private resume %s after metadata write failed",
                storage_path,
            )
        raise
    return {"id": document_id, **record, "createdAt": None}


def download_user_resume(*, uid: str, document_id: str) -> tuple[bytes, dict[str, Any]]:
    reference = _resume_reference(document_id)
    snapshot = reference.get()
    if not snapshot.exists:
        raise LookupError("Resume not found.")
    record = snapshot.to_dict() or {}
    storage_path = record.get("storagePath")
    expected_prefix = f"users/{uid}/documents/{snapshot.id}"
    if record.get("ownerUid") != uid or storage_path != expected_prefix:
        raise LookupError("Resume not found.")
    blob = get_storage_bucket().blob(storage_path)
    try:
        content = blob.download_as_bytes()
    except NotFound as error:
        raise LookupError("Resume file not found.") from error
    return content, record


def delete_user_resume(*, uid: str, document_id: str) -> None:
    reference = _resume_reference(document_id)
    snapshot = reference.get()
    if not snapshot.exists:
        raise LookupError("Resume not found.")
    record = snapshot.to_dict() or {}
    storage_path = record.get("storagePath")
    expected_prefix = f"users/{uid}/documents/{snapshot.id}"
    if record.get("ownerUid") != uid or storage_path != expected_prefix:
        raise LookupError("Resume not found.")

    blob = get_storage_bucket().blob(storage_path)
    try:
        blob.delete()
    except NotFound:
        logger.warning("Resume metadata %s referred to a missing object", snapshot.id)
    reference.delete()
