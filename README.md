# AI Career Roadmap Generator

A vanilla JavaScript web app and Capacitor Android shell for student career guidance and college placement workflows. The repository contains Firebase, FastAPI, Firestore, Storage, Gemini, and Android integration code, but **is not production-ready**: live Firebase/Gemini configuration is absent, career assessment is not implemented, API rate limiting is not configured, and Android release build/device validation is outstanding. The backend suite passed 53 tests in the latest local run; live service flows remain unverified. See the [QA report](docs/TESTING.md) before deployment.

**Security notice:** A Gemini API key was found in the environment template and appeared in inspection output. It was removed from the template; revoke/rotate it before use. Keep the replacement in local `.env` or Secret Manager only.

Documentation: [installation](docs/INSTALLATION.md) · [Firebase setup](docs/FIREBASE_SETUP.md) · [API](docs/API.md) · [database](docs/DATABASE.md) · [deployment](docs/DEPLOYMENT.md) · [final project status](docs/FINAL_PROJECT.md) · [integration report](INTEGRATION_REPORT.md) · [bug report](BUG_REPORT.md) · [API test report](API_TEST_REPORT.md) · [security audit](SECURITY_AUDIT.md) · [final setup guide](FINAL_SETUP_GUIDE.md)

## Requirements

- Python 3.12 recommended (the included Cloud Run container uses Python 3.12); other versions have not been verified here
- Node.js and npm for Firebase CLI and Capacitor tooling (the backend is Python)
- A Firebase project with Authentication, Cloud Firestore, and Storage enabled
- Android Studio and the Android SDK to build/run Android
- A Gemini API key for career recommendation generation

## Start the backend

From the project root:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Set the backend environment values described below, then run:

```powershell
uvicorn backend.app.main:app --reload
```

The health endpoint is `http://127.0.0.1:8000/health`; interactive API documentation is at `http://127.0.0.1:8000/docs`. Health remains public and does not require Firebase credentials. Firebase-protected endpoints return an explicit error when Firebase Admin is not configured.

## Start the web frontend

In another terminal from the project root:

```powershell
python -m http.server 5500 --directory frontend
```

Open `http://localhost:5500`. Add the Firebase Web App configuration to `frontend/js/firebase-config.js`. Local web development uses `http://127.0.0.1:8000`; before Firebase Hosting deployment, set `WEB_API_BASE_URL` in `frontend/js/config.js` to the deployed HTTPS API origin. The web UI will not expose role-based workspace navigation until FastAPI verifies the account.

## Firebase Console setup

1. Create a Firebase project. In **Project settings → General**, register a Web App and copy its Web configuration to `frontend/js/firebase-config.js`. The Web configuration is public client configuration, not a private credential.
2. In **Authentication → Sign-in method**, enable **Email/Password** and **Google**. Choose a support email for Google sign-in.
3. In **Authentication → Settings → Authorized domains**, add the web app's real hostname. `localhost` is needed for local web testing.
4. Create the default Cloud Firestore database and enable Firebase Storage. Copy the exact Storage bucket name from Project settings.
5. From the project root, authenticate the Firebase CLI and deploy the checked-in rules:

   ```powershell
   npx firebase-tools login
   npx firebase-tools deploy --only hosting,firestore,storage --project YOUR_FIREBASE_PROJECT_ID
   ```

   Do not deploy before setting the project ID. The rules deny access by default; the first authenticated user is provisioned by FastAPI and receives the `student` role.
6. Configure FastAPI with a service account or Application Default Credentials (ADC). For local development, create a service account key only if ADC is unavailable; the ignored convenience path is `backend/secrets/firebase-service-account.json`. Set `GOOGLE_APPLICATION_CREDENTIALS` to its absolute path. Never put the key in the frontend, `.env`, or source control. The server identity needs Firebase Authentication user/claims administration, Firestore access, and Storage object access.
7. Once the service account is available, create an account through the app and copy its Firebase UID from **Authentication → Users**. Grant initial platform access from the project root:

   ```powershell
   python -m backend.scripts.bootstrap_super_admin FIREBASE_UID
   ```

   Confirm the prompt. The selected user must sign in again to receive the new custom claims. Create `colleges/{collegeId}` records before assigning placement officers.
8. A super admin can assign a role through `PUT /api/v1/admin/users/{uid}/role`, using a Firebase ID token as the bearer token. Example JSON:

   ```json
   {"role":"placement_officer","collegeId":"college-document-id"}
   ```

   Supported role values are `student`, `placement_officer`, and `super_admin`. Placement officers require an existing college. Role changes are audited, increment the user's authorization version, update Firebase custom claims, and revoke refresh tokens. A user must sign in again after a role change.

## Firebase data and access model

The application uses these Firestore collections: `colleges`, `users`, `departments`, `student_profiles`, `career_roles`, `skill_catalog`, `assessments`, `recommendations`, `ai_usage`, `roadmaps`, `resources`, `projects`, `resumes`, `job_descriptions`, `interviews`, `progress_events`, `placement_drives`, `applications`, `notifications`, `audit_logs`, `training_programs`, `training_enrollments`, and `system_settings`.

- Firebase UID is the user document ID and owner identifier.
- Clients cannot create or edit role claims, authorization versions, college assignments, or audit events. A first sign-in calls `/api/v1/auth/provision`; FastAPI assigns the default student role and issues the server-managed custom claims.
- Firestore rules check role, college, and authorization version against the protected `users/{uid}` record. FastAPI independently verifies Firebase ID tokens and current authorization before protected routes; Firebase Admin SDK bypasses Firestore rules.
- Student profiles and private records are scoped to their owner. Placement officers are limited to the college in their server-issued claims. Super-admin role changes are restricted to the authenticated admin endpoint and the one-time CLI bootstrap.
- College assignment and role changes are performed by a super admin. Students cannot set their own role or college. Placement APIs scope Firestore Admin SDK queries to the verified college claim and recheck the owning user's role and college before returning private student summaries.
- Resumes are stored under `users/{uid}/documents/{documentId}`. Storage rules permit only the owning student with current authorization to read or delete their files. No public download URL is created. The app accepts PDF/DOCX files up to 10 MiB.
- Career recommendation documents and AI usage events are created by FastAPI using Firebase Admin. Students can read only their own recommendations; only super admins can read AI usage history. Client writes to both collections are denied.
- The rules currently make feature collections read-only or deny writes where a trusted product API is not implemented yet.

## College placement management

The placement officer workspace and super-admin workspace use FastAPI and live Firestore records; they do not contain sample student or reporting data. Before a student appears in an officer's list, a super admin must assign the student's account to a college and the student must save a profile with a department and graduation year.

Placement officer endpoints (all require the verified `placement_officer` role and use the officer's claimed college; supplying another college ID is rejected):

- `GET /api/v1/placement/dashboard`
- `GET /api/v1/placement/students?department_id=...&graduation_year=...&search=...&limit=...` and `GET /api/v1/placement/students/{uid}`
- `GET|POST /api/v1/placement/departments`; `PATCH /api/v1/placement/departments/{department_id}`
- `GET /api/v1/placement/skill-analytics`
- `GET|POST /api/v1/placement/training-programs`; `PATCH /api/v1/placement/training-programs/{program_id}`
- `GET|POST /api/v1/placement/training-programs/{program_id}/enrollments`; `PATCH /api/v1/placement/training-enrollments/{enrollment_id}`
- `GET|POST /api/v1/placement/drives`; `PATCH|DELETE /api/v1/placement/drives/{drive_id}`
- `GET /api/v1/placement/applications`; `PATCH /api/v1/placement/applications/{application_id}/status`
- `GET /api/v1/placement/reports/{readiness|department_skills|roadmap_completion|career_interests|applications|training_progress}`
- `GET /api/v1/placement/reports/{report_type}/export?format=csv|xlsx|pdf`

Student placement endpoints (require the verified `student` role and use the student's assigned college):

- `GET /api/v1/placement/student/drives` lists only published drives for that college and reports unmet criteria.
- `GET /api/v1/placement/student/applications` lists the student's own submissions.
- `POST /api/v1/placement/student/drives/{drive_id}/applications` accepts an optional owned `resume_id` and answers.

Application submission rechecks college membership, profile ownership, department/year/readiness/skill requirements, the deadline, resume ownership, and duplicate applications on the server. Placement-drive eligibility is a preparation indicator, not an employment guarantee. Training programs support dates, capacity, department/year targeting, student enrollment, and tracked progress. Terminal application statuses (rejected, selected, or withdrawn) cannot be changed through the officer status endpoint. Mutations, including student submissions, are recorded in `audit_logs`.

The readiness score is a preparation indicator, not an employment probability or guaranteed selection result. It combines saved skill match (weight 0.35), roadmap progress (0.25), and mock-interview average (0.30), renormalized over available signals; it is shown only when at least two signals exist. Resume upload/analysis status is displayed separately and is not converted into an ATS or readiness score. Missing data remains unscored.

Super-admin endpoints:

- `GET|POST /api/v1/admin/colleges`; `PATCH /api/v1/admin/colleges/{college_id}`
- `GET /api/v1/admin/users`; `POST /api/v1/admin/users/invitations`
- `PUT /api/v1/admin/users/{uid}/role` (role changes require an existing provisioned Firebase user)
- `GET /api/v1/admin/dashboard`
- `GET /api/v1/admin/catalogue/careers` and `/api/v1/admin/catalogue/skills`; `POST|PATCH /api/v1/admin/catalogue/{careers|skills}/entries[/{entry_id}]`
- `GET /api/v1/admin/ai-usage`, `GET /api/v1/admin/audit-logs`
- `GET|PATCH /api/v1/admin/settings`

An invited user is created with a server-generated, undisclosed temporary credential. The admin frontend then asks Firebase Authentication to send a password-reset email so the account holder sets their own password; no password or reset link is returned by FastAPI. If email delivery fails, the account remains created and the reset email can be retried from Firebase Authentication.

Placement, application, college, department, catalogue, training, settings, and audit mutations are denied to Firebase clients by Firestore rules; changes go through FastAPI so authorization and audit logging cannot be bypassed. The API independently enforces role and college authorization because Firebase Admin SDK bypasses Firestore rules. Deploy the updated Firestore rules before enabling these features.

Deploy both rule files with Firebase CLI whenever they change. Do not use permissive test rules in a live project.

## Android app (Capacitor)

The Android app wraps the existing `frontend` files; it does not use a second UI or backend. The native application ID is `com.careeros.aicareerroadmap` and its display name is `AI Career Roadmap Generator`. Change the ID in `capacitor.config.json` before registering the Android app in Firebase or distributing a build.

### Configure the deployed API

Before building, set `ANDROID_API_BASE_URL` in `frontend/js/config.js` to the deployed FastAPI **HTTPS origin**, for example `https://api.your-domain.example` (do not include a path, query, or trailing route). Android rejects HTTP URLs in this setting, and the native manifest disables cleartext traffic. The app displays an API URL warning and does not send requests while the value is empty.

Add the Capacitor Android WebView origin `https://localhost` and the deployed web origin to the backend's `CORS_ORIGINS`. The deployed FastAPI service must have a valid public TLS certificate and accept the Firebase bearer tokens used by the existing web client. Do not enable Android cleartext traffic to connect to a development machine; use an HTTPS staging endpoint instead.

### Firebase Android setup

1. In Firebase Console → Project settings → Your apps, register an Android app with application ID `com.careeros.aicareerroadmap`.
2. Download its `google-services.json` and place it at `android/app/google-services.json`. This credential/configuration file is ignored by Git; do not commit it.
3. In Firebase Authentication, enable Email/Password and Google providers. Add the debug and release SHA-1 fingerprints to the Android app. For Play Store distribution, also add the Play App Signing SHA-1 and download the refreshed config file.
4. The Capacitor Firebase Authentication plugin's Google provider is enabled in `android/variables.gradle`. Native Google sign-in returns an ID token to the existing Firebase JavaScript Auth session, which is then used for Firestore and FastAPI. Firebase Auth persistence on Android uses IndexedDB local persistence.
5. Keep `frontend/js/firebase-config.js` populated with the same Firebase project's public Web App settings. Do not put Gemini keys, service-account keys, or other server credentials in the Android or frontend files.

### Build and run with Android Studio

Install Node.js, npm, Android Studio, Android SDK Platform 35, Android SDK Build-Tools, and a compatible JDK (JDK 21). From the repository root in PowerShell:

```powershell
npm.cmd install
npm.cmd run android:sync
npm.cmd run android:open
```

In Android Studio:

1. Wait for Gradle sync to finish. If prompted, install the Android SDK platform/build tools requested by the project.
2. Create or select an emulator (API 23 or newer), or connect a USB-debugging-enabled device.
3. Select **Run → Run 'app'** to install and launch. Use a valid Firebase configuration and the HTTPS API origin above for authenticated backend features.
4. For a debug APK, select **Build → Build Bundle(s) / APK(s) → Build APK(s)**. Android Studio reports the APK path on completion.

Equivalent debug APK build from the repository root:

```powershell
npm.cmd run android:sync
.\android\gradlew.bat -p android assembleDebug
```

The APK is written to `android\app\build\outputs\apk\debug\app-debug.apk`. For release distribution, use **Build → Generate Signed Bundle / APK** and a private release keystore; never commit the keystore or passwords. Increment `versionCode` in `android/app/build.gradle` for each published release.

### Android behavior and permissions

- The existing responsive bottom navigation and safe-area CSS are reused in the WebView.
- Capacitor, Firebase JavaScript modules, and the existing Google font import require an internet connection; the app does not cache Firebase or API data for offline use.
- The Android back button closes an open dialog or mobile drawer first, then follows the in-app route history; at the root it exits the app.
- Resume PDF/DOCX selection uses Android's system document picker through the existing file input and private upload API. No camera, microphone, or broad storage permission is requested: the app does not scan documents or upload audio.
- The native manifest requests only `INTERNET`; cleartext traffic is disabled. Capacitor's Gradle sync copies the current `frontend` files and registers the native plugins.
- Capacitor, its Android platform, and the Firebase Authentication plugin are maintained on the Capacitor 7 major line. After changing frontend code, plugins, or Firebase configuration, run `npm.cmd run android:sync` before rebuilding.

## AI career recommendations

The authenticated student API provides:

- `POST /api/v1/career-recommendations` — deterministic top-five career compatibility scoring plus Gemini explanations, project suggestions, and preparation timelines.
- `GET /api/v1/career-recommendations?limit=20` — the signed-in student's recommendation history.
- `GET /api/v1/career-recommendations/{recommendation_id}` — one recommendation owned by the signed-in student.
- `GET /api/v1/admin/ai-usage?limit=100` — usage history restricted to super admins.

The default compatibility score is `0.35I + 0.30K + 0.15E + 0.10G + 0.10A`, where interest, technical skill, education, career-goal, and aptitude matches each range from 0 to 100. If no aptitude assessment is supplied, aptitude is neutral at 50. This score is a compatibility indicator, not an employment probability or guarantee. Weights can be adjusted with the five `CAREER_SCORE_WEIGHT_*` environment variables; they must remain between 0 and 1 and sum to 1.

Career recommendations use deterministic server-side career, technology, role, and score data. Gemini generates explanations and personalized projects/timelines but cannot supply scores, job-role facts, certifications, courses, or URLs. To return learning resources or certifications, add documents to the `resources` collection with `isPublished: true`, `isVerified: true`, a supported `resourceType` (`certification`, `course`, or `learning_resource`), a non-empty `title`, an HTTPS `url`, and optionally `provider`, `description`, `domains`, and `skills`. Domain tags should match the career domain labels or IDs. Only these verified records can appear in the response; if no matching records exist, the resource lists are empty.

The API persists a recommendation and its successful usage event in one Firestore batch. Failed, quota-limited, and invalid Gemini responses also create usage events when Firestore is available. The response is validated against Pydantic models. Configure Firebase Admin credentials as above and set `GEMINI_API_KEY` in the server's untracked `.env`; never place it in frontend configuration. Live generation requires valid Firebase and Gemini configuration.

## Skill gaps, learning roadmaps, and progress

The authenticated student experience includes a deterministic skill-gap analyzer and Gemini-generated weekly learning plans:

- `POST /api/v1/skill-gaps/analyze` compares `career_domain` and `current_skills` against the server-side career catalogue. Each skill is `{ "skill": "Python", "proficiency": "intermediate" }`; proficiency must be `beginner`, `intermediate`, or `advanced`.
- `POST /api/v1/roadmaps` generates and saves a plan. `duration` accepts `30_days`, `60_days`, `90_days`, `3_months`, `6_months`, `12_months`, or `custom`. Custom plans require `custom_duration_days` from 7 to 365. The request can include `current_skills`, `study_hours_per_week` (2–40), and optional `focus_notes`.
- `GET /api/v1/roadmaps?limit=20` lists the signed-in student's saved plans; `GET /api/v1/roadmaps/{roadmap_id}` retrieves one owned plan.
- `PATCH /api/v1/roadmaps/{roadmap_id}/progress` accepts an `item_type` of `task`, `assignment`, `project`, `milestone`, `assessment`, or `certification`, plus the item's ID and a `completed` boolean. Progress is recalculated in a Firestore transaction and a private `progress_events` record is appended.
- `POST /api/v1/roadmaps/{roadmap_id}/regenerate` creates a revised plan using the prior plan's progress and optional updated focus notes. The old plan remains available as a superseded, read-only record.

Preset durations resolve to 30, 60, 90, 90, 180, and 365 days respectively. Plans include sequential weekly goals, daily tasks, verified resources, assignments, milestones, assessments, projects, and optional curated certifications. Short plans schedule up to five daily tasks per week; plans longer than 90 days use up to three. Partial final weeks are constrained to the selected duration.

The frontend accepts current skills as one `Skill name: proficiency` entry per line and uses the signed-in Firebase ID token for all requests. Roadmap documents and progress writes are server-only; users can only read and update their own plans through the API. Gemini can select resource IDs but cannot create names or URLs: add eligible course/learning resource and certification documents to Firestore `resources` with `isPublished: true`, `isVerified: true`, a supported `resourceType`, a title, an HTTPS URL, and matching `domains`/`skills` tags. Only verified resource records are returned.

Skill match is a deterministic comparison of attained versus required proficiency, weighted by core-skill priority; it is a learning-planning indicator, not a measure of job eligibility. Required levels are curated as beginner, intermediate, or advanced in `backend/app/services/skill_gap.py`. Estimated learning baselines are 12, 24, and 40 hours for those levels and scale with the remaining proficiency steps; treat them as guidance, not validated completion-time estimates.

Roadmap generation uses the existing `GEMINI_API_KEY` and `GEMINI_MODEL` server settings and records token usage in `ai_usage`. Firebase Admin credentials and a curated resource catalogue are also required. Skill-gap analysis itself is deterministic and does not call Gemini.

## Resume and job-description analysis

The student-only document analyzer uses authenticated FastAPI endpoints:

- `POST /api/v1/resumes` — upload a private PDF or DOCX resume, up to 10 MiB.
- `POST /api/v1/resumes/{resume_id}/analyze` — extract structured resume details, compare evidence with 1–5 selected career roles, and request improvement guidance from Gemini.
- `GET /api/v1/resumes/{resume_id}/analysis` — retrieve the saved analysis; `GET /api/v1/resumes` lists the student's own files.
- `DELETE /api/v1/resumes/{resume_id}` — permanently remove the private Storage object and its Firestore metadata.
- `POST /api/v1/job-descriptions/analyze` — analyze pasted job-description text and compare requirements with the student's profile and an optional analyzed resume.
- `GET /api/v1/job-descriptions?limit=20` and `GET /api/v1/job-descriptions/{analysis_id}` — retrieve private analysis history and individual results.
- `DELETE /api/v1/job-descriptions/{analysis_id}` — permanently remove a saved description and its analysis.

Resume uploads are validated by the backend, including file type, size, PDF structure/page count, and DOCX package limits. PDF and DOCX text extraction is bounded; scanned-image resumes, password-protected PDFs, OCR, and visual-layout inspection are not supported. Email addresses, phone numbers, contact lines, links, and a detected first-line name are redacted before resume text is sent to Gemini. Job-description contact details and links are redacted before analysis. Uploaded documents and saved job descriptions are private and owner-scoped; client writes are denied, and FastAPI verifies Firebase ID tokens and ownership. Gemini output is schema-validated and source-grounded where the API returns extracted facts. AI usage is recorded in `ai_usage`.

The resume review is guidance, not an ATS score or hiring prediction. Review the improved draft and verify every factual statement before using it. Gemini cannot guarantee job selection. Live analysis requires valid Firebase Admin and Gemini configuration; no sample or fabricated analysis is displayed when those services are unavailable.

## AI mock interviews

The authenticated student-only mock interview API provides:

- `POST /api/v1/interviews` — generate a private session with a category (`hr`, `technical`, `python`, `java`, `web_development`, `database`, `cloud_computing`, `devops`, `networking`, `cybersecurity`, or `project_based`), difficulty (`beginner`, `intermediate`, or `advanced`), and 3–10 questions.
- `POST /api/v1/interviews/{interview_id}/answers` — submit the current question's answer for feedback and scores in technical accuracy, clarity, relevance, problem-solving, and communication quality.
- `POST /api/v1/interviews/{interview_id}/complete` — after all answers are submitted, generate the final performance summary, dimension averages, weak topics, and improvement roadmap. This operation can be retried if Gemini is unavailable.
- `GET /api/v1/interviews?limit=20` and `GET /api/v1/interviews/{interview_id}` — list and retrieve the authenticated student's sessions.
- `DELETE /api/v1/interviews/{interview_id}` — remove an owned session and its stored answers/report.

Sessions and results are written by FastAPI using Firebase Admin; client writes to `interviews` are denied. Every endpoint verifies the Firebase ID token, requires the student role, and scopes access to the owner UID. Questions are generated in one batch, but the API reveals only answered questions and the current question until the session is complete. Gemini output is schema-validated, duplicate questions are rejected, and AI usage is recorded in `ai_usage`. Answer email addresses, phone-like strings, and URLs are redacted before evaluation; the submitted answer remains in the owner's private session record. Optional browser speech recognition is performed on-device where supported; only its transcript is submitted, not audio. All scores are practice guidance, not objective certification or a prediction of employment.

## Environment and Firebase values

Backend values go in the untracked root `.env` file:

| Variable | Purpose |
| --- | --- |
| `APP_NAME` | FastAPI application title |
| `APP_ENV` | Environment label |
| `GEMINI_API_KEY` | Server-only Gemini API key used for career recommendations, roadmaps, document analysis, and mock interviews |
| `GEMINI_MODEL` | Gemini model name; defaults to `gemini-2.5-flash` |
| `CAREER_SCORE_WEIGHT_INTEREST` | Interest-match weight; defaults to `0.35` |
| `CAREER_SCORE_WEIGHT_TECHNICAL_SKILL` | Technical-skill-match weight; defaults to `0.30` |
| `CAREER_SCORE_WEIGHT_EDUCATION` | Education-match weight; defaults to `0.15` |
| `CAREER_SCORE_WEIGHT_CAREER_GOAL` | Career-goal-match weight; defaults to `0.10` |
| `CAREER_SCORE_WEIGHT_APTITUDE` | Aptitude-match weight; defaults to `0.10` |
| `FIREBASE_PROJECT_ID` | Firebase project ID used by Admin SDK |
| `FIREBASE_STORAGE_BUCKET` | Firebase Storage bucket name |
| `GOOGLE_APPLICATION_CREDENTIALS` | Absolute path to a local service-account JSON file such as `backend/secrets/firebase-service-account.json`; leave empty to use ADC |
| `CORS_ORIGINS` | JSON array of allowed frontend origins, including the deployed web origin |

The frontend's `frontend/js/firebase-config.js` contains Firebase Web App values: `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, and `appId`. Do not put Gemini keys, service-account keys, or other server credentials there.

## Validation

Run backend tests from the project root:

```powershell
python -m pytest
```
