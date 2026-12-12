# CareerGo — Firebase to Supabase Migration & Rollback Plan

## 1. Pre-Migration Backup (Before Retiring Legacy Firebase Project)

Do **not** delete your external Firebase project (`ai-career-roadmap-genera-cdeec`) until production traffic has run cleanly on Supabase and all migrated user accounts and records are verified.

1. Export Firebase Auth users (metadata + emails + providers; never expose password hashes in logs or Git):
   ```bash
   firebase auth:export backup/firebase-users.json --format=json --project=ai-career-roadmap-genera-cdeec
   ```
2. Export Cloud Firestore collections (`users`, `student_profiles`, `roadmaps`, `saved_courses`, `course_enrollments`, `progress_events`, `resumes`, `recommendations`, `job_descriptions`, `interviews`) into a backup bucket or JSON bundle.
3. Download any legacy files from Cloud Storage for Firebase before disabling Firebase Storage.

## 2. Supabase Project Provisioning & SQL Migrations

Execute the three SQL migration files in your Supabase project's **SQL Editor** (or via `supabase db push`) in exact order:

1. `supabase/migrations/001_careergo_schema.sql` — Creates all 25 core PostgreSQL tables + `firebase_user_migrations`, indexes, `updated_at` triggers, and the `on_auth_user_created` trigger.
2. `supabase/migrations/002_careergo_rls.sql` — Enables Row Level Security on every table and installs strict `student`, `placement_officer`, `super_admin`, and verified-catalog policies.
3. `supabase/migrations/003_careergo_storage.sql` — Creates the 4 private storage buckets (`careergo-resumes`, `careergo-certificates`, `careergo-learning-materials`, `careergo-assets`) with `public = false`, MIME/size restrictions, and UID-scoped `storage.objects` policies.

## 3. Supabase Authentication & Google OAuth Setup

1. In **Supabase Dashboard → Authentication → URL Configuration**:
   - **Site URL**: `https://<your-careergo-domain>`
   - **Redirect URLs**:
     - `https://<your-careergo-domain>/`
     - `http://localhost:3000/`
     - `com.careeros.aicareerroadmap://auth/callback` (Android Capacitor deep link)
2. In **Supabase Dashboard → Authentication → Providers → Google**:
   - Enable the Google provider and enter your Google Cloud OAuth Web Client ID and Client Secret.
   - Copy Supabase's callback URL (`https://<project-ref>.supabase.co/auth/v1/callback`) into your Google Cloud Console OAuth Client's **Authorized redirect URIs**.
3. In **Supabase Dashboard → Authentication → Providers → Email**:
   - Enable Email/Password sign-up, Email Confirmations, and Password Reset emails.

## 4. User Account & Data Migration Strategy

Because Firebase Auth uses a modified scrypt hash format that Supabase Auth (GoTrue) does not import directly:

- **Google OAuth accounts**: Automatically map seamlessly when the user signs in with Google on Supabase using their verified email.
- **Email/Password accounts**: Imported via `scripts/migrate-firebase-to-supabase.js` with `firebase_user_migrations` tracking `firebase_uid -> supabase_user_id`. Run with `--send-reset-emails` to notify users to set a new password securely via Supabase Auth recovery links.

```bash
# Step 1: Dry run first to verify record counts and UID mapping
node scripts/migrate-firebase-to-supabase.js --input=./backup/firebase-export.json --dry-run

# Step 2: Live migration (requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in env)
node scripts/migrate-firebase-to-supabase.js --input=./backup/firebase-export.json --send-reset-emails
```

## 5. Verification Checklist Before Decommissioning Firebase

- [ ] New email/password user registration + email verification works end-to-end.
- [ ] Email/password login, password reset, and logout work end-to-end.
- [ ] Continue with Google works on Web and Capacitor Android (`com.careeros.aicareerroadmap://auth/callback`).
- [ ] Student A cannot read or mutate Student B's `student_profiles`, `roadmaps`, `resumes`, `interviews`, or private files (verified by PostgreSQL RLS + Storage RLS).
- [ ] `placement_officer` and `super_admin` endpoints reject unauthorized `student` tokens with HTTP `403`.
- [ ] All 4 private storage buckets (`careergo-resumes`, `careergo-certificates`, `careergo-learning-materials`, `careergo-assets`) reject direct unauthenticated public URL access and issue temporary signed URLs only for verified owners.
- [ ] Gemini roadmap, skill-gap, resume, job-description, and mock-interview generation succeed when `GEMINI_API_KEY` is configured.

## 6. Rollback Plan

If a critical issue occurs during cutover:
1. Keep the previous Git commit / release tag (`pre-supabase-migration`) deployable on your host.
2. Because the legacy Firebase project is **not deleted**, rolling back the web/API deployment to the previous commit restores Firebase Auth/Firestore access immediately.
3. Any newly created records in Supabase during the cutover window remain intact in PostgreSQL and can be exported cleanly before retrying cutover.
