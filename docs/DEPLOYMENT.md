# Deployment guide

## Release status

Deployment configuration is prepared, not deployed. The current QA result is **NO-GO**: live Firebase/Gemini configuration is missing, API rate limiting is absent, career assessment is unfinished, and Android release/device validation is blocked. The backend suite passed locally (53 tests); this does not verify live services. Do not expose the API publicly until the blockers in [Testing report](TESTING.md) are closed.

## Firebase Hosting

1. Set `WEB_API_BASE_URL` in `frontend/js/config.js` to the deployed FastAPI HTTPS origin.
2. Set `frontend/js/firebase-config.js` to the public Web App config for the same Firebase project.
3. Set backend `CORS_ORIGINS` to the exact Firebase Hosting origin(s).
4. Authenticate Firebase CLI and deploy:

   ```powershell
   npx firebase-tools login
   npx firebase-tools deploy --only hosting,firestore,storage --project YOUR_FIREBASE_PROJECT_ID
   ```

`firebase.json` serves only `frontend/`, and sets `nosniff`, frame denial, and a restrictive referrer policy. The checked-in `firebase-config.js` is intentionally blank until project setup.

## Cloud Run API

The root `Dockerfile` builds the FastAPI service on Python 3.12, runs as a non-root user, and does not copy frontend, Android, `.env`, or service-account files into the image. A local Docker build was not possible because Docker is unavailable.

Before deploying:

- Create a dedicated Cloud Run service account with least-privilege Firebase Auth administration, Firestore, and Storage access.
- Store `GEMINI_API_KEY` in Secret Manager and grant that service account access to the secret.
- Use Cloud Run Application Default Credentials; do not set `GOOGLE_APPLICATION_CREDENTIALS` to a key file.
- Set `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `CORS_ORIGINS`, and the Gemini model as Cloud Run environment values.
- Configure production CORS origins for the Firebase Hosting site and Capacitor's `https://localhost` origin.
- Set an explicit Cloud Run region, min/max instance policy, concurrency, timeout, and resource limits appropriate for document/AI calls.

Example build/deploy commands (replace placeholders; **not run or validated here**):

```powershell
gcloud builds submit --tag REGION-docker.pkg.dev/PROJECT/REPOSITORY/career-roadmap-api:VERSION
gcloud run deploy career-roadmap-api `
  --image REGION-docker.pkg.dev/PROJECT/REPOSITORY/career-roadmap-api:VERSION `
  --region REGION `
  --service-account career-roadmap-runtime@PROJECT.iam.gserviceaccount.com `
  --set-env-vars "FIREBASE_PROJECT_ID=PROJECT,FIREBASE_STORAGE_BUCKET=BUCKET,CORS_ORIGINS=[`"https://PROJECT.web.app`",`"https://localhost`"]" `
  --set-secrets "GEMINI_API_KEY=gemini-api-key:latest"
```

Do not deploy as a directly public production service until rate limiting is in place. Prefer a controlled API Gateway/load-balancer edge with Firebase ID-token validation, Cloud Run invocation restricted to the gateway identity, and request throttling. FastAPI must continue its own Firebase token/role/owner checks. A Firebase API key in web code is not a request-throttling secret.

After deployment, verify `/health`, `/docs`, CORS preflight, invalid/expired Firebase ID tokens, role boundaries, owner isolation, college isolation, Gemini quotas, upload limits, and audit events using non-production test accounts.

## Android release

Before sync/build:

1. Set `ANDROID_API_BASE_URL` in `frontend/js/config.js` to the deployed HTTPS origin.
2. Configure `frontend/js/firebase-config.js` and `android/app/google-services.json`.
3. Confirm OAuth package ID and debug/release SHA fingerprints.
4. Sync current frontend and native plugins:

   ```powershell
   npm.cmd install
   npm.cmd run android:sync
   ```

Build from the repository root with JDK 21 and Android SDK Platform 35 installed:

```powershell
.\android\gradlew.bat -p android assembleRelease
.\android\gradlew.bat -p android bundleRelease
```

Unsigned outputs are under `android\app\build\outputs\apk\release\` and `android\app\build\outputs\bundle\release\`. For distribution, configure signing through a private keystore or Android Studio's signed-bundle flow; never commit signing keys/passwords. Increment `versionCode`, install the signed artifact on supported devices, and test Google sign-in, persistent login, file picker, back button, and HTTPS network failures.

This workspace did not generate an APK/AAB: Java/JDK and Android SDK tools are absent, and no release signing key is supplied.
