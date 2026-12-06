# API documentation

FastAPI generates the complete interactive schema at `/docs` and JSON OpenAPI at `/openapi.json` when the service is running. This guide summarizes the implemented routes; it does not claim that external Firebase or Gemini calls have been live-tested.

## Authentication

Send a Firebase ID token as `Authorization: Bearer <id-token>` for protected routes. FastAPI verifies the token (including revocation), then compares role, authorization version, and college assignment with the server-owned Firestore user record.

| Method | Route | Access |
|---|---|---|
| `GET` | `/health` | Public liveness response |
| `POST` | `/api/v1/auth/provision` | Valid Firebase identity |
| `GET` | `/api/v1/auth/me` | Any provisioned role |
| `PUT` | `/api/v1/admin/users/{uid}/role` | Super admin |

## Student APIs

| Method | Route | Purpose |
|---|---|---|
| `POST`, `GET` | `/api/v1/career-recommendations` | Generate and list owned recommendations |
| `GET` | `/api/v1/career-recommendations/{recommendation_id}` | Get an owned recommendation |
| `POST` | `/api/v1/skill-gaps/analyze` | Deterministic skill-gap comparison |
| `POST`, `GET` | `/api/v1/roadmaps` | Generate and list owned roadmaps |
| `GET` | `/api/v1/roadmaps/{roadmap_id}` | Get an owned roadmap |
| `PATCH` | `/api/v1/roadmaps/{roadmap_id}/progress` | Update task, project, assessment, or certification progress |
| `POST` | `/api/v1/roadmaps/{roadmap_id}/regenerate` | Regenerate an owned roadmap |
| `GET`, `POST` | `/api/v1/resumes` | List or upload private resumes |
| `GET`, `DELETE` | `/api/v1/resumes/{resume_id}` | Download or delete an owned resume |
| `POST` | `/api/v1/resumes/{resume_id}/analyze` | Analyze an owned resume |
| `GET` | `/api/v1/resumes/{resume_id}/analysis` | Retrieve saved resume analysis |
| `POST` | `/api/v1/job-descriptions/analyze` | Analyze pasted job-description text |
| `GET` | `/api/v1/job-descriptions` and `/api/v1/job-descriptions/{analysis_id}` | List/get owned job-description analyses |
| `DELETE` | `/api/v1/job-descriptions/{analysis_id}` | Delete an owned analysis |
| `POST`, `GET` | `/api/v1/interviews` | Start an interview / list own history |
| `GET`, `DELETE` | `/api/v1/interviews/{interview_id}` | Read/delete an owned interview |
| `POST` | `/api/v1/interviews/{interview_id}/answers` | Submit an answer |
| `POST` | `/api/v1/interviews/{interview_id}/complete` | Generate a final report |
| `GET` | `/api/v1/placement/student/drives` | List published drives for the student's college |
| `GET` | `/api/v1/placement/student/applications` | List the student's own applications |
| `POST` | `/api/v1/placement/student/drives/{drive_id}/applications` | Apply after server-side eligibility checks |

There is **no career-assessment API** in the current implementation. The assessment screen explicitly does not submit or store answers.

## Placement officer and super-admin APIs

Placement officers can access only their claimed college. Super admins can administer platform-wide records. The placement route inventory includes:

- Officer dashboard, student directory/detail, departments, skill analytics, training programs/enrollments, drives, applications, reports, and CSV/XLSX/PDF exports under `/api/v1/placement/...`.
- Super-admin dashboard, colleges, users/invitations/roles, career and skill catalogue, AI usage, audit logs, and system settings under `/api/v1/admin/...`.

See the route declarations in `backend/app/api/routes/placement.py` and the generated `/docs` schema for request/response fields and constraints.

## Errors and operational limits

- `401`: missing, invalid, expired, revoked, or stale Firebase authorization.
- `403`: authenticated role or eligibility check failed.
- `404`: requested private record is absent or not owned/authorized.
- `409`: state conflict such as a duplicate placement application.
- `413` / `415` / `422`: file size, media type, or validation failure.
- `429`: upstream Gemini quota errors may be surfaced. The API does **not** currently have an application or distributed request-rate limiter.
- `503`: Firebase, Storage, or Gemini service unavailable.

Rate limiting is a production blocker. Configure a shared edge control such as Cloud Armor/API Gateway and appropriate per-user AI quotas before exposing Cloud Run publicly. Do not treat Gemini provider quotas as an application abuse control.
