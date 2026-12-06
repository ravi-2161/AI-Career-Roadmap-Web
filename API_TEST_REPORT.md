# API Test Report

## Summary

**Result: partial; authenticated integration sign-off is not possible.** The complete backend suite and local FastAPI health endpoint passed. A route-access smoke test confirmed unauthenticated requests are rejected. Firebase/Gemini credentials are not configured, so live service tests remain blocked.

## Executed checks

| Test | Result |
|---|---|
| `python -m pytest backend\tests\test_api_route_contracts.py backend\tests\test_firebase_authorization.py backend\tests\test_interviews.py backend\tests\test_placement.py -q` | **PASS** — 25 passed, 2 third-party deprecation warnings. |
| `python -m pytest -q` | **PASS** — 53 passed, 2 third-party deprecation warnings. |
| PyMuPDF import | **PASS** — `python -c "import fitz"` succeeded. |
| FastAPI health endpoint | **PASS** — launched local Uvicorn and received HTTP 200 from `/health`. |
| In-process unauthenticated route smoke test | **PASS for access control only** — 67 route operations enumerated without a shim; `/health` returned `200`; all protected operations returned `401`. |
| Frontend JavaScript syntax | **PASS** — `node --check` succeeded for all 13 files under `frontend/js`. |
| Capacitor sync | **PASS** — `npm.cmd run android:sync` succeeded; source and packaged Android `app.js` hashes matched. |

## Coverage limits

- No authenticated Firebase ID token was available. Protected endpoint success responses, ownership checks against actual Firestore data, role-specific response shapes, and token revocation were not live-tested.
- No request was sent to Gemini. Model output validation, provider quota errors, retries, and persisted AI usage were not live-tested.
- Firestore and Storage Emulator rules tests were not run. No live upload, download, delete, export, or cross-college data test was performed.
- The 67-operation smoke test checks unauthorized access behavior, not every request schema or successful response format.
- Android endpoint parity was inspected at source/config level only; no APK/AAB or device test was completed.

## Important existing test assertions

The passing focused suite includes API/CORS contract checks, Firebase authorization tests, interview behavior tests, and placement authorization/report tests. It provides unit-level evidence only; mocks and in-process requests do not replace service-backed integration tests.

## Reproduction

Run the focused suite from the repository root in PowerShell:

```powershell
python -m pytest backend\tests\test_api_route_contracts.py backend\tests\test_firebase_authorization.py backend\tests\test_interviews.py backend\tests\test_placement.py -q
```

The full suite passed in the current Python environment:

```powershell
python -m pytest -q
```

Start FastAPI and inspect its generated OpenAPI schema with:

```powershell
uvicorn backend.app.main:app --reload
```

Then open `http://127.0.0.1:8000/docs`. Avoid using real student documents or production data in integration tests.
