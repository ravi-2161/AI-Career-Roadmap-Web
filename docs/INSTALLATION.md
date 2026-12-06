# Installation guide

This guide covers local development. It does not imply that live Firebase or Gemini flows have been verified.

## Prerequisites

- Python 3.12 recommended
- Node.js and npm for Capacitor tasks
- Firebase project credentials/configuration for authenticated features
- Gemini API key for Gemini-backed features
- For Android: Android Studio, Android SDK Platform 35, Build Tools, and JDK 21

The Cloud Run container uses Python 3.12. The latest local check on Windows/Python 3.14 successfully imported PyMuPDF and ran the full backend suite; Python 3.12 is still recommended for parity with Cloud Run.

## Backend

From the project root in PowerShell:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Set the server-side values in `.env`:

- `GEMINI_API_KEY` and optionally `GEMINI_MODEL`
- `FIREBASE_PROJECT_ID`
- `FIREBASE_STORAGE_BUCKET`
- `GOOGLE_APPLICATION_CREDENTIALS` for a local service-account JSON file, or configure Google Application Default Credentials
- `CORS_ORIGINS` as a JSON array containing the exact local origins
- Career score weight variables only if changing the default weights; they must sum to `1.0`

For local development, the ignored path `backend\secrets\firebase-service-account.json` is available. Set `GOOGLE_APPLICATION_CREDENTIALS` to its absolute path. Never put the key in `frontend/`, `android/`, `.env`, or a container image; use Cloud Run ADC in production.

Start FastAPI from the project root:

```powershell
uvicorn backend.app.main:app --reload
```

Health check: `http://127.0.0.1:8000/health`. Interactive OpenAPI docs: `http://127.0.0.1:8000/docs`.

## Web frontend

In another terminal:

```powershell
python -m http.server 5500 --directory frontend
```

Open `http://localhost:5500`. Copy the public Web App settings from Firebase Console to `frontend/js/firebase-config.js`. This file contains public Firebase client configuration, not a server credential.

For production, set `WEB_API_BASE_URL` in `frontend/js/config.js` to the HTTPS origin of the API. A non-localhost deployment with this value empty will not fall back to a localhost API.

## Android

Configure Firebase Android and the HTTPS API origin as described in [Firebase setup](FIREBASE_SETUP.md), then:

```powershell
npm.cmd install
npm.cmd run android:sync
npm.cmd run android:open
```

Build instructions and release signing requirements are in [Deployment guide](DEPLOYMENT.md). A local release build was not possible in the current environment because Java/Android SDK tooling is unavailable.

## Test commands

```powershell
python -m pytest -q
```

Run only the currently runnable suites if the PyMuPDF import fails in your Python environment:

```powershell
python -m pytest backend\tests\test_firebase_authorization.py backend\tests\test_interviews.py backend\tests\test_placement.py -q
```

See the [Testing report](TESTING.md) for the actual results from this workspace and unverified integration requirements.
