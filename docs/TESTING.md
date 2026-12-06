# QA and security testing report

**Review date:** 2026-12-06  
**Environment:** Windows, Python 3.14, Node/npm installed; only Python 3.14 is registered. Firebase CLI, `gcloud`, Docker, Java/JDK, Android SDK, and `adb` are unavailable. Firebase Web config and Android API origin are placeholders.

## Result summary

**Release decision: NO-GO.** The full backend test suite passes locally, but Firebase/Gemini credentials are not configured, the Firebase Emulator and live service flows were not tested, API rate limiting is absent, career assessment is unfinished, and Android release/device validation is outstanding. Do not represent the project as production-ready.

## Checks run

| Check | Result | Evidence |
|---|---|---|
| Selected backend regression tests | **PASS** | `python -m pytest backend\tests\test_api_route_contracts.py backend\tests\test_firebase_authorization.py backend\tests\test_interviews.py backend\tests\test_placement.py -q` — 25 passed, 2 third-party deprecation warnings. These use mocked service dependencies; they are not live Firebase/Gemini tests. |
| API unauthorized route smoke test | **PASS for access control only** | 67 route operations were exercised in-process without a shim: `/health` returned 200; all protected operations returned 401 without credentials. No authenticated response contract was verified by this smoke test. |
| Full backend suite | **PASS** | `python -m pytest -q` — 53 passed, 2 third-party deprecation warnings. |
| PyMuPDF import | **PASS** | `python -c "import fitz"` succeeded in the latest environment check. |
| Frontend JavaScript syntax | **PASS** | `node --check` passed for all 13 source JS files, including the Firebase configuration guard. |
| Backend route collision scan | **PASS** | Static scan found no duplicate explicitly declared method/path pairs across 63 API endpoints. The AI usage route/response contract regression test is included in the passing suite. |
| Firebase deployment JSON | **PASS** | `firebase.json` parsed successfully after Hosting configuration was added. Firestore/Storage rules were not emulator-compiled. |
| Capacitor asset/plugin sync | **PASS** | `npm.cmd run android:sync` copied the current frontend and found Capacitor App and Firebase Authentication plugins; SHA-256 hashes confirmed the Android `app.js` matches the frontend source after the dashboard updates. |
| Android release APK/AAB | **BLOCKED** | `gradlew assembleRelease` fails because no Java/JDK is installed; Android SDK tooling is also absent. No release artifact was generated. |
| Browser layout | **PARTIAL** | Shared browser pages show login/registration with Firebase setup messaging. Responsive widths were checked at 320, 390, 768, 1024, and 1440 px without horizontal overflow on the public screen. Authenticated screens could not be exercised. |
| Credential scan | **PASS, limited** | No literal Google API key/private-key patterns were found under `frontend/` or `android/`; Firebase config values remain blank placeholders. |
| Cloud deploy | **NOT RUN** | No Firebase CLI, `gcloud`, Docker, project credentials, or deployment target is available. |

## Requested feature matrix

| Area | QA status |
|---|---|
| Registration and email/password login | Firebase client flows exist, but no configured Firebase project; live registration/login not tested. |
| Google authentication | Web and native code paths exist; OAuth/Firebase project configuration is absent; not live-tested. |
| Role-based access | Authorization tests passed in the selected suite; live ID-token/claims flow not tested. |
| Student profile creation | Client Firestore service and owner-scoped rules exist; no Firebase Emulator/integration test was run. |
| Career recommendation UI | Connected to the existing authenticated recommendation API and saved history. JavaScript syntax passed; authenticated browser/API behavior remains unverified because Firebase is not configured. |
| Career assessment | **Not implemented.** The UI explicitly says it does not submit or save answers; there is no assessment API. |
| Gemini recommendations | Backend route/service and unit tests pass; no Gemini key is configured, so live generation and quota behavior were not tested. |
| Skill-gap analysis | Backend implementation and tests pass; live Firestore data was not used. |
| Roadmap generation and progress | Backend implementation and tests pass; live Firestore data was not used. |
| Resume upload and analysis | Backend validation/storage/analysis tests pass, including document processing. No live Storage/Gemini operation was run. |
| Job-description analysis | Backend implementation and tests pass; no live Gemini request was run. |
| Mock interviews | Service tests pass; live Gemini/Firestore behavior is unverified. |
| Placement dashboards and access | Placement tests ran successfully, including college isolation and export tests; no live Firestore data test was run. |
| Reports and exports | CSV/XLSX/PDF service tests passed within placement suite; live Firestore export not tested. |
| Android application | Capacitor sync passed and generated assets were refreshed; install, back button, camera/file picker, network behavior, and APK/AAB build were not verified on a device. |

## Security checks and findings

| Control | Result |
|---|---|
| Unauthorized requests | Unit tests reject missing/invalid bearer tokens and stale authorization versions; live Firebase token validation not exercised. |
| Role escalation | Tests cover role guards and provisioning that must not overwrite a newer administrator role. Admin claims changes remain live-unverified. |
| Cross-college access | Placement tests verify officer queries/details are college-scoped; tests pass. No live multi-college Firestore test was run. |
| File upload validation | Code checks extension/MIME, size, PDF signature/structure/pages, and DOCX ZIP limits. The backend suite passed; live Storage behavior is unverified. |
| API key exposure | A nonempty Gemini key was found in `.env.example`, removed from the template, and appeared in inspection output. Treat it as exposed and rotate it before use. Credential fields in `.env.example` are blank; no `.env` or service-account JSON is present in the workspace. |
| Firestore/Storage rules | Rules are restrictive by inspection and direct writes to curated resources/projects were changed to server-only. Firebase Emulator/CLI validation was unavailable. |
| Backend token verification | `verify_id_token(check_revoked=True)` and Firestore claim comparison are implemented and unit-tested with mocks; no live token test. |
| API rate limiting | **FAIL / deployment blocker.** No application-level or distributed rate limiter is present. Gemini provider quota handling is not abuse protection. |

## Fixes applied during this review

- Added Firebase Hosting configuration and baseline response headers.
- Added a Cloud Run Dockerfile using a non-root user and a `.dockerignore` that excludes environment files and credentials.
- Excluded backend tests and Android signing materials from the Docker build context.
- Made deployed web API configuration explicit and HTTPS-only; localhost fallback is limited to local development.
- Connected the student career recommendation screen to existing backend endpoints and saved history.
- Replaced student dashboard placeholder metrics with authenticated profile, roadmap, recommendation, and interview data with loading/error states.
- Fixed report export filename access by exposing `Content-Disposition` through CORS and adding a regression test.
- Removed nonempty credential values from `.env.example`; kept all template secrets blank and expanded service-account ignore patterns.
- Required a Firebase Storage bucket in the frontend configuration gate.
- Synced Android assets/plugins so the packaged frontend matches the current source.
- Denied direct client writes to curated `resources` and `projects`; writes must use trusted server credentials.
- Added the requested installation, Firebase, API, database, deployment, testing, and final-project documentation.

## Required before release

1. Implement or remove the advertised career-assessment feature; the current screen is not functional.
2. Add and test shared API/AI request quotas (for example, an edge rate limit plus per-user AI quotas).
3. Keep the 53-test backend suite passing; Python 3.12 remains recommended to match the Cloud Run runtime.
4. Rotate the exposed Gemini key, then configure Firebase Web/Android apps, Google OAuth fingerprints, Firestore/Storage, the replacement Gemini Secret Manager value, Cloud Run service identity, and production CORS origins.
5. Deploy and emulator-test Firestore and Storage rules.
6. Build and install Android debug/release variants with JDK/SDK; sign release output with a separately managed keystore.
7. Perform authenticated end-to-end checks using test accounts and isolated Firebase data.
