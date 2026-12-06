# Bug Report

## Confirmed fixes

| Issue | Impact | Fix | Verification |
|---|---|---|---|
| Browser JavaScript could not read report export filenames from `Content-Disposition` because the header was not exposed by CORS. | Export downloads could lose the server-provided filename in browser code. | Added shared CORS configuration exposing `Content-Disposition`. | CORS regression test passed in the targeted backend suite (25 tests passed). |
| Student career recommendation screen was a disconnected placeholder despite existing backend endpoints. | Students could not generate or review recommendations from the UI. | Added an authenticated frontend service, profile-backed request form, saved-history loading, result rendering, and responsive styles. | All 13 frontend JavaScript files passed `node --check`; authenticated flow was not tested without Firebase configuration. |
| Student home dashboard showed unavailable/placeholder metrics rather than saved account activity. | Dashboard did not surface existing profile and learning data. | Connected profile status, saved roadmap progress, career recommendation, and interview history; added loading, empty, retry, and error states. | JavaScript syntax and Capacitor sync passed; signed-in browser/API flow remains unverified. |
| Android packaged assets could lag behind frontend source changes. | Device could run stale UI code. | Ran Capacitor sync after the frontend changes. | Sync passed; SHA-256 of source and Android `app.js` matched. |
| Firebase initialization could proceed without a configured Storage bucket. | Firebase Storage operations could fail later with an unclear SDK error. | Added `storageBucket` to the required Firebase Web config fields. | Frontend syntax passed; live initialization awaits actual Firebase Web config. |

## Open defects and risks

| Priority | Finding | Evidence / effect | Required action |
|---|---|---|---|
| Critical | Firebase and Gemini are not configured in this workspace. | Firebase client values, API origins, and `GEMINI_API_KEY` are blank; live sign-in, storage, database, and AI flows cannot run. | Configure a dedicated Firebase project and server-side credentials/secrets; run authenticated end-to-end tests. |
| Critical | A nonempty Gemini key was present in `.env.example` and appeared in inspection output. | The template now contains no key, but that key must be considered compromised. | Revoke/rotate it immediately; put only the replacement in local ignored `.env` or Secret Manager. |
| High | No application/distributed API rate limiter or per-user AI quota is configured. | Authenticated endpoints can be abused despite provider quotas. | Add shared edge/API controls and per-user AI quotas before public deployment. |
| High | Android APK/AAB was not built or tested. | JDK and Android SDK tools are unavailable in this environment. | Install required Android toolchain, build, install on device/emulator, and exercise native flows. |
| Medium | Career assessment is advertised but not implemented. | There is no assessment API; the screen does not save or submit assessment answers. | Implement the end-to-end assessment or remove the feature claim from navigation/product docs. |
| Medium | Firebase Firestore/Storage rules have not been emulator-tested or deployed in this audit. | Source review and unit tests cannot prove deployed rule behavior. | Run Firebase Emulator rule tests and deploy reviewed rules to the intended project. |
| Medium | Authenticated browser workflows and actual export downloads were unavailable. | No configured user, Firebase project, or running API was available for end-to-end browser validation. | Use isolated test accounts and verify the full UI-to-API behavior before release. |

## Scope notes

These are confirmed repository or environment findings. No speculative exploit was reproduced. The rate-limiting issue is a deployment control gap, not evidence that an attack occurred. Environment blockers are distinguished from application defects above.
