# Security Audit

## Overall assessment

**Release status: NO-GO until configuration and controls are completed.** The source includes meaningful owner, role, and college authorization checks, but deployed Firebase rules and live identity flows were unavailable. The missing API rate limiter is a high-priority deployment blocker.

## Findings

| Area | Finding | Evidence level |
|---|---|---|
| Firebase ID tokens | FastAPI verifies Firebase ID tokens and compares current role/authorization version with server-owned user data. Selected authorization tests passed. | Source inspection + unit tests; no live token. |
| Role escalation | Registration provisions the student role; privileged role changes are restricted to admin/bootstrap paths. | Source inspection + selected role tests; live claims refresh not tested. |
| College isolation | Placement service scopes records to the verified officer college. Placement tests include college-isolation cases and passed in the focused suite. | Source inspection + unit tests; no live multi-college database. |
| Firestore rules | Rules are restrictive by inspection and direct client writes to server-managed data are denied. | Static review only; Firebase Emulator/deployment unavailable. |
| Storage privacy | Document objects use private user-scoped paths and backend upload/download handling; public URLs are not intended. | Source inspection only; no live Storage operation or emulator test. |
| Upload validation | Backend validates file type/size and document structure; the current full test suite passes. | Source inspection + unit tests; no live Storage operation. |
| Secrets | A nonempty Gemini key was present in `.env.example`, removed, and appeared in inspection output. The workspace now has no `.env` or service-account JSON; Firebase Web config is blank. | Treat the exposed key as compromised and rotate. No key value is included in this report. |
| CORS | Configurable origin allowlist is used; report filename header is now explicitly exposed. Production origins must be exact and HTTPS. | Source inspection + CORS regression test. |
| Rate limiting | No shared API rate limiter or per-user AI quota is present. | Source inspection; **high-priority blocker**. |
| Logging and audit | Administrative and placement mutations are routed through audited backend services. | Source inspection and selected placement tests; no live Firestore audit verification. |
| Android transport | Production API origins require HTTPS, but Android origin is currently blank. | Source inspection; Android build/device behavior unverified. |

## Testing performed

- Full backend suite: 53 passed with two third-party deprecation warnings, including Firebase authorization and placement checks.
- Unauthenticated API smoke test: `/health` returned `200`; all 66 protected route operations returned `401` (67 route operations total).
- A local Uvicorn server returned HTTP `200` from `/health`.
- Secret-pattern scan of frontend/Android source passed in the earlier audit run.
- Firebase Emulator rules tests, live Auth/Firestore/Storage tests, and penetration testing were not performed.

## Required controls before deployment

1. Add shared edge/API rate limiting and per-user AI request quotas. Provider quotas alone do not prevent abuse.
2. Run Firestore and Storage rules tests using Firebase Emulator; verify student ownership, officer college boundaries, and administrator-only role changes.
3. Run authenticated tests against a dedicated Firebase project, including stale/revoked tokens, role changes, cross-college requests, file download/delete, and report exports.
4. Store Gemini credentials in Secret Manager or an equivalent server-side secret store; use Cloud Run service identity/ADC for Firebase Admin when deployed.
5. Set exact production `CORS_ORIGINS`, `WEB_API_BASE_URL`, and `ANDROID_API_BASE_URL` HTTPS origins. Never use wildcard CORS for credentialed access.
6. Confirm Firebase Auth authorized domains and Android OAuth SHA fingerprints; keep `google-services.json` and service-account keys out of source control.
7. Retest file limits, PDF parsing, and error responses under the supported Python runtime.

This report documents source findings and executed tests; it is not a certification or guarantee that the deployed system is secure.
