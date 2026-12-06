# Firebase setup guide

## Create and configure the project

1. Create a Firebase project and register a Web App under **Project settings → General**.
2. Copy the Web App's public config to `frontend/js/firebase-config.js`.
3. Enable **Email/Password** and **Google** under **Authentication → Sign-in method**.
4. Add `localhost` and the eventual Firebase Hosting domain under **Authentication → Settings → Authorized domains**.
5. Create Cloud Firestore and Firebase Storage in the intended region.
6. For Android, register an app with application ID `com.careeros.aicareerroadmap`, download `google-services.json` to `android/app/google-services.json`, and configure debug/release SHA fingerprints. Add Play App Signing fingerprints before Play Store release.

The Web App configuration belongs in `frontend/js/firebase-config.js`. It is public client configuration and is not read from `.env`. Configure `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, and `appId` from the Firebase Console; do not put Gemini or service-account credentials in this file.

Under **Authentication → Settings → Authorized domains**, add `localhost` for local browser development and the exact production web host before deployment. Confirm Email/Password and Google providers are enabled under **Authentication → Sign-in method**. The domain allowlist is a Firebase Console setting and cannot be verified from this repository.

Do not commit `google-services.json` or any service-account key. The Android file is ignored by Git.

## Deploy Firestore and Storage rules

Install/authenticate Firebase CLI, select the intended project, and inspect the rules before deployment:

```powershell
npx firebase-tools login
npx firebase-tools deploy --only firestore,storage --project YOUR_FIREBASE_PROJECT_ID
```

The checked-in rules bind roles, authorization versions, and college membership to the protected `users/{uid}` document and custom claims. Client access defaults to deny. Direct client writes are intentionally denied for server-managed career data, roadmaps, documents, interviews, placement records, curated resources/projects, and audit records. Student-owned profiles and assessments have narrowly scoped client rules.

Firebase Admin SDK calls bypass these rules. FastAPI must retain its independent ID-token, role, owner, and college checks. Never replace the rules with permissive development rules in a live project.

## Backend identity

For local development, use Google Application Default Credentials where possible. If a service-account JSON is required, the ignored local convenience path is `backend/secrets/firebase-service-account.json`; set `GOOGLE_APPLICATION_CREDENTIALS` to its absolute path. The file and the entire `backend/secrets/` directory are gitignored. Set `FIREBASE_PROJECT_ID` and `FIREBASE_STORAGE_BUCKET` in the backend environment. For production, prefer the Cloud Run service identity below rather than shipping a key file.

For Cloud Run, use its attached service identity and Application Default Credentials; do not upload a key file. Grant only the permissions needed for Firebase Authentication user/claims administration, Firestore access, and Storage object operations. Configure `GEMINI_API_KEY` through Secret Manager.

The backend reads `GEMINI_API_KEY`, `GEMINI_MODEL`, `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `GOOGLE_APPLICATION_CREDENTIALS`, and `CORS_ORIGINS` from the environment (the optional career-score weight variables are listed in `.env.example`). Keep `.env` local and never commit the service-account JSON. The project ID in `frontend/js/firebase-config.js`, `FIREBASE_PROJECT_ID`, and the service-account JSON `project_id` must all match. They are currently unconfigured in this workspace, so a match has not been verified.

## Verify local Firebase and Gemini connections

From the project root, after configuring `.env` and `frontend/js/firebase-config.js`, run:

```powershell
python -m backend.scripts.check_integrations
```

The checker independently verifies Firebase project ID consistency, Admin SDK initialization, a read-only Firestore lookup, Storage bucket access, and a real Gemini generation request. It never prints configuration values or generated content. To additionally verify a real Firebase ID token, rerun with `--verify-auth-token`; the token is requested using hidden terminal input and is not stored. The check exits nonzero if any required connection check fails or token verification is skipped.

## Bootstrap the first administrator

1. Register a user through Firebase Authentication.
2. Copy that Firebase UID.
3. From the project root, run `python -m backend.scripts.bootstrap_super_admin FIREBASE_UID` and confirm the prompt.
4. Have the administrator sign out and back in to receive refreshed custom claims.
5. Create college records before assigning placement officers.

Only the server-side role-assignment API or the bootstrap script may grant privileged roles. A normal registration is provisioned as a student.

## Google authentication

Web Google sign-in uses Firebase's popup flow. Android Google sign-in uses the Capacitor Firebase Authentication plugin and requires the Android app registration, matching package ID, OAuth fingerprints, and `google-services.json`. The repository does not include project-specific OAuth credentials, so live Google sign-in has not been tested.

## Data and files

Resume objects are stored privately under `users/{uid}/documents/{documentId}`. Storage rules deny direct client uploads; use the authenticated FastAPI upload endpoint. Do not create public download URLs.

See [Database documentation](DATABASE.md) for ownership, college scope, and write paths. See [QA report](TESTING.md) for the unrun emulator and live authentication checks.
