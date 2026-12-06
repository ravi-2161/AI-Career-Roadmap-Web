from pathlib import Path

import firebase_admin
from firebase_admin import credentials, firestore, storage
from google.cloud.firestore_v1.client import Client as FirestoreClient
from google.cloud.storage.bucket import Bucket

from backend.app.core.config import settings


def get_firestore_client() -> FirestoreClient:
    return firestore.client(app=get_firebase_app())


def get_firebase_app() -> firebase_admin.App:
    try:
        return firebase_admin.get_app()
    except ValueError:
        pass

    credential = None
    if settings.google_application_credentials:
        credential_path = Path(settings.google_application_credentials)
        if not credential_path.is_file():
            raise FileNotFoundError(
                f"Firebase service-account file was not found: {credential_path}"
            )
        credential = credentials.Certificate(str(credential_path))

    options = {
        key: value
        for key, value in {
            "projectId": settings.firebase_project_id,
            "storageBucket": settings.firebase_storage_bucket,
        }.items()
        if value
    }
    return firebase_admin.initialize_app(credential, options or None)


def get_storage_bucket() -> Bucket:
    return storage.bucket(app=get_firebase_app())
