# Database and storage documentation

The application uses Cloud Firestore with Firebase Authentication UIDs as user identifiers. Firebase Admin SDK code must enforce authorization itself because Admin SDK operations bypass Firestore Rules.

## Collections

| Collection | Main data | Ownership and write path |
|---|---|---|
| `users` | UID, email/name, role, `collegeId`, `authVersion` | Created/managed by trusted backend; a user may update only display name/photo fields. |
| `colleges` | Institution name, location, status | Super-admin APIs; clients cannot write. |
| `departments` | College-scoped department metadata | Placement/admin APIs; clients cannot write. |
| `student_profiles` | Degree, department, graduation year, interests | Student may create/update/delete own profile subject to rules; backend rechecks owner and college. |
| `assessments` | Assessment records | Owner-scoped student writes are allowed by rules, but the assessment UI/API is not implemented. |
| `career_roles`, `skill_catalog` | Curated careers and skills | Readable to authorized clients; managed through trusted admin API. |
| `recommendations` | Structured career recommendations and scores | FastAPI writes; students read only their own records. |
| `roadmaps` | Plan, tasks, progress, completion state | FastAPI writes; students read/update only through owner-checked APIs. |
| `progress_events` | Roadmap progress history | FastAPI writes; owner-scoped reads. |
| `resources`, `projects` | Curated learning resources/project catalogue | Published records may be read according to rules; client writes are denied. No dedicated management UI/API exists for these collections. |
| `resumes` | Private Storage metadata | FastAPI writes; owner-checked APIs list and delete. |
| `job_descriptions` | Private analysis history | FastAPI writes; owner-checked APIs read/delete. |
| `interviews` | Questions, submitted answers, evaluations, reports | FastAPI writes; owner-checked APIs manage records. |
| `placement_drives` | College-scoped employer opportunities and eligibility | Placement APIs write; published drives are readable to members of that college. |
| `applications` | Student application and officer status | FastAPI writes; owner, authorized college officer, and super-admin reads. |
| `training_programs`, `training_enrollments` | College-scoped training and progress | Placement APIs write; authorized owner/college reads. |
| `ai_usage` | Feature, token counts, status, error category | Backend writes; super-admin reads. |
| `audit_logs` | Actor, action, target, before/after | Trusted server writes; super-admin reads. |
| `system_settings` | Platform configuration | Admin APIs write; super-admin reads. |
| `notifications` | User notifications | Owner reads; server writes. |

## Authorization invariants

- The Firestore document ID in `users` is the Firebase UID.
- Role, `authVersion`, and `collegeId` in Firebase custom claims must match the server-managed `users/{uid}` document.
- Students own private records through `ownerUid == request.auth.uid`.
- Placement staff operations are filtered by verified `collegeId`; the backend must also verify the student's assigned college before returning a profile or application.
- Students cannot assign roles or college membership to themselves.
- Client writes for server-managed placement, AI, document, roadmap, audit, and curated catalogue collections are denied. Deploy `firestore.rules` and `storage.rules` before production use.

## Storage

Resume objects use `users/{uid}/documents/{documentId}`. Uploads are limited to PDF/DOCX and 10 MiB, validated by FastAPI, and stored without a public URL. Storage rules deny client create/update/delete; downloads and deletions go through owner-checked API routes.

## Indexes and maintenance

`firestore.indexes.json` contains the checked-in composite indexes. Deploy with:

```powershell
npx firebase-tools deploy --only firestore:rules,firestore:indexes --project YOUR_FIREBASE_PROJECT_ID
```

Configure retention/TTL policies for audit and AI-usage data according to institutional policy. The project does not currently define automatic retention or deletion schedules; do not assume one exists.
