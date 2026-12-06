"""Run real, read-only Firebase and Gemini connectivity checks."""

from __future__ import annotations

import getpass
import json
import re
import sys
from collections.abc import Callable
from pathlib import Path
from uuid import uuid4

import firebase_admin.auth

from backend.app.core.config import settings
from backend.app.core.firebase import (
    get_firebase_app,
    get_firestore_client,
    get_storage_bucket,
)
from backend.app.services.gemini import get_gemini_client

PROJECT_ROOT = Path(__file__).resolve().parents[2]
WEB_CONFIG_PATH = PROJECT_ROOT / "frontend" / "js" / "firebase-config.js"
DEFAULT_SERVICE_ACCOUNT_PATH = (
    PROJECT_ROOT / "backend" / "secrets" / "firebase-service-account.json"
)

_SECRET_PATTERNS = (
    re.compile(r"-----BEGIN [^-]+-----.*?-----END [^-]+-----", re.DOTALL),
    re.compile(
        r'(?i)("?(?:api[_ -]?key|access[_ -]?token|private[_ -]?key)"?\s*:\s*")[^"]*("?)'
    ),
    re.compile(r"AIza[0-9A-Za-z_-]{20,}"),
)

Check = Callable[[], str]
results: dict[str, bool | None] = {}
_provided_id_token = ""


def _redact_error(error: Exception) -> str:
    message = str(error).replace("\r", " ").replace("\n", " ").strip()
    for secret in (settings.gemini_api_key, _provided_id_token):
        if secret:
            message = message.replace(secret, "[REDACTED]")
    for pattern in _SECRET_PATTERNS:
        message = pattern.sub("[REDACTED]", message)
    return message or "No additional error detail was provided."


def _run_check(name: str, check: Check) -> bool:
    try:
        detail = check()
    except Exception as error:
        results[name] = False
        print(f"FAIL - {name}: {type(error).__name__}: {_redact_error(error)}")
        return False

    results[name] = True
    print(f"PASS - {name}: {detail}")
    return True


def _configured_service_account_path() -> Path:
    configured_path = settings.google_application_credentials.strip()
    if not configured_path:
        raise RuntimeError(
            "GOOGLE_APPLICATION_CREDENTIALS is not set. Set it to the absolute "
            "path of backend\\secrets\\firebase-service-account.json."
        )

    path = Path(configured_path).expanduser()
    if not path.is_absolute():
        raise RuntimeError("GOOGLE_APPLICATION_CREDENTIALS must be an absolute path.")
    if not path.is_file():
        raise FileNotFoundError(
            "The file configured by GOOGLE_APPLICATION_CREDENTIALS was not found."
        )
    return path


def _validate_firebase_runtime_config() -> None:
    if not settings.firebase_project_id.strip():
        raise RuntimeError("FIREBASE_PROJECT_ID is not configured.")
    service_account_path = _configured_service_account_path()
    service_account_project_id = _read_project_id_from_service_account(
        service_account_path
    )
    if service_account_project_id != settings.firebase_project_id.strip():
        raise RuntimeError(
            "FIREBASE_PROJECT_ID does not match the service-account project_id."
        )


def _read_project_id_from_service_account(path: Path) -> str:
    with path.open(encoding="utf-8") as service_account_file:
        service_account = json.load(service_account_file)
    project_id = service_account.get("project_id")
    if not isinstance(project_id, str) or not project_id.strip():
        raise ValueError("The service-account JSON has no project_id.")
    return project_id.strip()


def _check_project_id_consistency() -> str:
    backend_project_id = settings.firebase_project_id.strip()
    if not backend_project_id:
        raise RuntimeError("FIREBASE_PROJECT_ID is not configured.")
    if not WEB_CONFIG_PATH.is_file():
        raise FileNotFoundError("The Firebase Web App config file was not found.")

    web_config = WEB_CONFIG_PATH.read_text(encoding="utf-8")
    web_project_match = re.search(
        r"""projectId\s*:\s*["']([^"']*)["']""",
        web_config,
    )
    web_project_id = web_project_match.group(1).strip() if web_project_match else ""
    if not web_project_id:
        raise RuntimeError("The Firebase Web App projectId is not configured.")

    service_account_path = (
        Path(settings.google_application_credentials).expanduser()
        if settings.google_application_credentials.strip()
        else DEFAULT_SERVICE_ACCOUNT_PATH
    )
    if not service_account_path.is_file():
        raise FileNotFoundError("The local Firebase service-account file was not found.")
    service_account_project_id = _read_project_id_from_service_account(
        service_account_path
    )

    if len({backend_project_id, web_project_id, service_account_project_id}) != 1:
        raise RuntimeError(
            "Firebase project IDs do not match across backend settings, Web App "
            "configuration, and service-account credentials."
        )
    return "Backend, Web App, and service-account project IDs match."


def _check_firebase_admin() -> str:
    _validate_firebase_runtime_config()
    get_firebase_app()
    return "Firebase Admin SDK initialized."


def _check_firestore() -> str:
    _validate_firebase_runtime_config()
    client = get_firestore_client()
    probe = client.collection("_integration_checks").document(uuid4().hex).get()
    if probe.exists:
        raise RuntimeError("The unique read-only Firestore probe unexpectedly exists.")
    return "Read-only Firestore lookup completed; no document was created."


def _check_storage() -> str:
    _validate_firebase_runtime_config()
    if not settings.firebase_storage_bucket.strip():
        raise RuntimeError("FIREBASE_STORAGE_BUCKET is not configured.")
    bucket = get_storage_bucket()
    if not bucket.exists():
        raise RuntimeError("The configured Firebase Storage bucket was not found.")
    return "Configured Firebase Storage bucket is reachable."


def _check_auth_token() -> str:
    _validate_firebase_runtime_config()
    if not _provided_id_token:
        raise RuntimeError("No Firebase ID token was provided.")
    claims = firebase_admin.auth.verify_id_token(
        _provided_id_token,
        app=get_firebase_app(),
        check_revoked=True,
    )
    if not isinstance(claims.get("uid"), str) or not claims["uid"]:
        raise RuntimeError("The verified token did not contain a user UID.")
    return "Firebase ID token verified with revocation checking."


def _check_gemini() -> str:
    client = get_gemini_client()
    response = client.models.generate_content(
        model=settings.gemini_model,
        contents="Reply with the single word OK.",
    )
    if not response.text or not response.text.strip():
        raise RuntimeError("Gemini returned an empty response.")
    return f"Gemini generation succeeded using configured model {settings.gemini_model}."


def main() -> int:
    global _provided_id_token

    if Path.cwd().resolve() != PROJECT_ROOT:
        print(
            "FAIL - Environment loading: Run this command from the project root "
            "so the root .env file is loaded."
        )
        return 2

    print("Configuration values are not displayed.")
    print(
        f"Root .env file: "
        f"{'present' if (PROJECT_ROOT / '.env').is_file() else 'missing'}"
    )
    for variable, value in (
        ("FIREBASE_PROJECT_ID", settings.firebase_project_id),
        ("FIREBASE_STORAGE_BUCKET", settings.firebase_storage_bucket),
        ("GOOGLE_APPLICATION_CREDENTIALS", settings.google_application_credentials),
        ("GEMINI_API_KEY", settings.gemini_api_key),
    ):
        print(f"CONFIG - {variable}: {'configured' if value.strip() else 'missing'}")
    web_config = (
        WEB_CONFIG_PATH.read_text(encoding="utf-8")
        if WEB_CONFIG_PATH.is_file()
        else ""
    )
    web_project_configured = bool(
        re.search(r"""projectId\s*:\s*["'][^"']+["']""", web_config)
    )
    print(
        "CONFIG - Firebase Web App projectId: "
        f"{'configured' if web_project_configured else 'missing'}"
    )

    _run_check("Firebase project ID consistency", _check_project_id_consistency)
    _run_check("Firebase Admin SDK initialization", _check_firebase_admin)
    _run_check("Cloud Firestore read", _check_firestore)
    _run_check("Firebase Storage bucket", _check_storage)

    if "--verify-auth-token" in sys.argv:
        _provided_id_token = getpass.getpass(
            "Firebase ID token (input hidden; it will not be displayed): "
        ).strip()
        _run_check("Firebase ID token verification", _check_auth_token)
    else:
        results["Firebase ID token verification"] = None
        print(
            "SKIP - Firebase ID token verification: rerun with "
            "--verify-auth-token to enter a token through hidden input."
        )

    _run_check("Gemini API generation", _check_gemini)

    failed = [name for name, result in results.items() if result is False]
    skipped = [name for name, result in results.items() if result is None]
    if failed or skipped:
        print(
            f"RESULT - {len(failed)} failed, {len(skipped)} skipped. "
            "Live integration verification is incomplete."
        )
        return 1

    print("RESULT - All configured Firebase and Gemini checks passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
