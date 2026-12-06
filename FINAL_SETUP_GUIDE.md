# Final Setup Guide

This guide covers local setup and the remaining project-specific configuration. No usable Firebase configuration, backend `.env`, service-account file/ADC, or Android build tools were available; live service and device behavior must still be tested.

**Credential hygiene:** A nonempty Gemini key was found in `.env.example`, removed, and appeared in inspection output. Revoke/rotate that key before use. Do not copy it from any earlier output; put only the replacement in the ignored local `.env` or Secret Manager.

## Prerequisites

- Python 3.12 (recommended; the included Cloud Run container uses 3.12)
- Node.js and npm
- Firebase project with Authentication, Firestore, and Storage enabled
- Gemini API key for AI-backed features
- For Android: Android Studio, JDK 21, Android SDK Platform 35, and Build Tools

## Configure the backend

From the project root in PowerShell:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Set these server-side values in `.env`:

| Variable | Required value |
|---|---|
| `GEMINI_API_KEY` | Server-side Gemini key; never put it in frontend or Android code. |
| `GEMINI_MODEL` | Model identifier approved for the project; default is specified in `.env.example`. |
| `FIREBASE_PROJECT_ID` | Exact Firebase/Google Cloud project ID. |
| `FIREBASE_STORAGE_BUCKET` | Exact bucket name from Firebase Project settings. |
| `GOOGLE_APPLICATION_CREDENTIALS` | Absolute local path to `backend\secrets\firebase-service-account.json`, or leave empty when using ADC. On Cloud Run, use an attached service identity instead of a key file. |
| `CORS_ORIGINS` | JSON array of exact local or deployed origins; do not use `*`. |
| `CAREER_SCORE_WEIGHT_*` | Optional compatibility weights; the five weights must sum to `1.0`. |

Start the backend:

```powershell
uvicorn backend.app.main:app --reload
```

Check `http://127.0.0.1:8000/health` and open interactive API docs at `http://127.0.0.1:8000/docs`.

## Configure Firebase

1. Create a Firebase project and register a Web App. Copy its public config fields into `frontend/js/firebase-config.js`.
2. Enable Email/Password and Google under **Authentication → Sign-in method**. Add the development hostname and production web domain to authorized domains.
3. Create Firestore and Storage in the intended region.
4. Register the Android app with application ID `com.careeros.aicareerroadmap`. Place `google-services.json` at `android/app/google-services.json` and add OAuth SHA fingerprints for debug/release signing.
5. Inspect and deploy `firestore.rules`, `storage.rules`, and indexes using the [Firebase setup guide](docs/FIREBASE_SETUP.md). Run Emulator rules tests first.
6. Configure local Firebase Admin with ADC where possible. If a service-account JSON is necessary, place it at `backend\secrets\firebase-service-account.json`; that directory is gitignored. Do not commit credentials.
7. Register a user, then bootstrap the initial super admin from the repository root:

   ```powershell
   python -m backend.scripts.bootstrap_super_admin FIREBASE_UID
   ```

8. Create college records before assigning placement officers. Test with separate student, officer, and admin accounts; verify that an officer cannot access another college.

## Configure frontend API origins

Edit `frontend/js/config.js`:

- Local web development may leave `WEB_API_BASE_URL` empty; localhost falls back to `http://127.0.0.1:8000`.
- Set `WEB_API_BASE_URL` to the deployed HTTPS FastAPI origin before Firebase Hosting deployment.
- Set `ANDROID_API_BASE_URL` to the same deployed HTTPS FastAPI origin before creating an Android package.

The API origin constants are build-time source settings, not backend environment variables. Never configure a production Android app to use localhost.

Serve the web frontend in another PowerShell terminal:

```powershell
python -m http.server 5500 --directory frontend
```

Open `http://localhost:5500`.

## Android build and device test

After Firebase Android configuration and API origin setup:

```powershell
npm.cmd install
npm.cmd run android:sync
npm.cmd run android:open
```

In Android Studio, wait for Gradle sync and select **Build → Build Bundle(s) / APK(s) → Build APK(s)** for a debug APK. To build from PowerShell after configuring JDK/SDK:

```powershell
Set-Location android
.\gradlew.bat assembleDebug
```

The debug APK is normally written to `android\app\build\outputs\apk\debug\app-debug.apk`. Install on a connected device/emulator with:

```powershell
adb install -r app\build\outputs\apk\debug\app-debug.apk
```

For a release Android App Bundle, configure signing securely in the local Gradle environment and run:

```powershell
.\gradlew.bat bundleRelease
```

Do not commit the signing keystore or passwords. Before release, test login persistence, role navigation, Android back behavior, file selection/upload, offline/network failure states, and a set of small/large phone and tablet sizes. The audit environment did not build or install an APK/AAB.

## Validation commands

```powershell
python -m pytest backend\tests\test_api_route_contracts.py backend\tests\test_firebase_authorization.py backend\tests\test_interviews.py backend\tests\test_placement.py -q
python -m pytest -q
```

The focused command passes 25 tests. The latest full suite passed 53 tests with two third-party deprecation warnings. Python 3.12 remains recommended to match the Cloud Run runtime.

## Feature and release caveats

- Career assessment is not implemented end-to-end.
- API rate limiting and per-user AI quotas must be added before public deployment.
- Live Firebase/Gemini, emulator rules, authenticated browser flows, Cloud Run deployment, and Android device tests remain outstanding.
- Review [INTEGRATION_REPORT.md](INTEGRATION_REPORT.md), [API_TEST_REPORT.md](API_TEST_REPORT.md), [SECURITY_AUDIT.md](SECURITY_AUDIT.md), and [BUG_REPORT.md](BUG_REPORT.md) for the audit findings.
