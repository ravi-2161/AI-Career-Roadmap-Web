from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from google.cloud.firestore_v1 import Client as FirestoreClient

from backend.app.core.firebase import get_firestore_client

FIRESTORE_COLLECTIONS = (
    "colleges",
    "users",
    "departments",
    "student_profiles",
    "career_roles",
    "skill_catalog",
    "assessments",
    "recommendations",
    "ai_usage",
    "roadmaps",
    "resources",
    "projects",
    "resumes",
    "job_descriptions",
    "interviews",
    "progress_events",
    "placement_drives",
    "applications",
    "notifications",
    "audit_logs",
    "training_programs",
    "training_enrollments",
    "system_settings",
)


def get_user_record(uid: str) -> dict[str, Any] | None:
    snapshot = get_firestore_client().collection("users").document(uid).get()
    if not snapshot.exists:
        return None
    return snapshot.to_dict()


def create_audit_event(
    *,
    actor_uid: str,
    action: str,
    target_uid: str,
    before: dict[str, Any] | None = None,
    after: dict[str, Any] | None = None,
    client: FirestoreClient | None = None,
) -> str:
    db = client or get_firestore_client()
    event_id = str(uuid4())
    db.collection("audit_logs").document(event_id).create(
        {
            "actorUid": actor_uid,
            "action": action,
            "targetUid": target_uid,
            "before": before,
            "after": after,
            "createdAt": datetime.now(timezone.utc),
        }
    )
    return event_id


