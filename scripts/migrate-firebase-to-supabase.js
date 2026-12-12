#!/usr/bin/env node
/**
 * CareerGo Firebase -> Supabase Migration CLI
 *
 * Usage:
 *   node scripts/migrate-firebase-to-supabase.js --input=./backup/firebase-export.json --dry-run
 *   node scripts/migrate-firebase-to-supabase.js --input=./backup/firebase-export.json
 *   node scripts/migrate-firebase-to-supabase.js --input=./backup/firebase-export.json --send-reset-emails
 *
 * Input JSON structure (export from legacy Firebase Auth + Firestore):
 * {
 *   "users": [{ "uid": "...", "email": "...", "emailVerified": true, "displayName": "...", "provider": "google.com|password", "role": "student" }],
 *   "student_profiles": [{ "ownerUid": "...", "fullName": "...", "college": "...", "degree": "...", "department": "...", "studyYear": "3", "graduationYear": 2027, "interests": "..." }],
 *   "roadmaps": [...],
 *   "saved_courses": [...],
 *   "course_enrollments": [...],
 *   "progress_events": [...],
 *   "resumes": [...],
 *   "recommendations": [...],
 *   "job_descriptions": [...],
 *   "interviews": [...]
 * }
 *
 * Important password policy:
 * Firebase Auth hashes use modified scrypt which Supabase GoTrue does not import directly.
 * Google sign-in users keep seamless access via verified email matching.
 * Email/password accounts are created with verified email status and require a password reset
 * (pass --send-reset-emails to trigger Supabase password recovery emails).
 */

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

function parseArgs(argv) {
  const args = { dryRun: false, sendResetEmails: false, input: "" };
  for (const item of argv) {
    if (item === "--dry-run") args.dryRun = true;
    else if (item === "--send-reset-emails") args.sendResetEmails = true;
    else if (item.startsWith("--input=")) args.input = item.slice("--input=".length);
  }
  return args;
}

function isUuid(value) {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function deterministicUuid(namespace, key) {
  const hash = crypto.createHash("sha256").update(`${namespace}:${key}`).digest();
  hash[6] = (hash[6] & 0x0f) | 0x40;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

async function resolveOrCreateSupabaseUser(admin, legacyUser, { dryRun, sendResetEmails }) {
  const email = String(legacyUser.email || "").trim().toLowerCase();
  if (!email) {
    return { skipped: true, reason: "Missing email address." };
  }
  const provider = String(legacyUser.provider || "email").toLowerCase();
  const isGoogle = provider.includes("google");
  const displayName = String(legacyUser.displayName || email.split("@")[0]).trim().slice(0, 120);

  if (dryRun) {
    return {
      supabaseUserId: deterministicUuid("dryrun-user", legacyUser.uid || email),
      email,
      provider: isGoogle ? "google" : "email",
      passwordResetRequired: !isGoogle,
      created: true
    };
  }

  // 1. Check existing migration table mapping first
  const { data: existingMap } = await admin
    .from("firebase_user_migrations")
    .select("supabase_user_id")
    .eq("firebase_uid", legacyUser.uid)
    .maybeSingle();

  if (existingMap?.supabase_user_id) {
    return {
      supabaseUserId: existingMap.supabase_user_id,
      email,
      provider: isGoogle ? "google" : "email",
      passwordResetRequired: !isGoogle,
      created: false
    };
  }

  // 2. Check if user already exists in profiles by email
  const { data: existingProfile } = await admin
    .from("profiles")
    .select("id")
    .eq("email", email)
    .maybeSingle();

  let supabaseUserId = existingProfile?.id || null;
  let created = false;

  if (!supabaseUserId) {
    const tempRandomPassword = crypto.randomBytes(32).toString("base64url");
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: tempRandomPassword,
      email_confirm: Boolean(legacyUser.emailVerified),
      user_metadata: {
        display_name: displayName,
        full_name: displayName,
        migrated_from_firebase: true
      }
    });
    if (error || !data?.user?.id) {
      throw new Error(`Failed to create Supabase user for ${email}: ${error?.message || "unknown error"}`);
    }
    supabaseUserId = data.user.id;
    created = true;

    if (!isGoogle && sendResetEmails) {
      await admin.auth.resetPasswordForEmail(email).catch((err) => {
        console.warn(`Warning: could not send password reset email to ${email}: ${err.message}`);
      });
    }
  }

  // Record stable Firebase UID -> Supabase Auth UUID mapping
  await admin.from("firebase_user_migrations").upsert({
    firebase_uid: legacyUser.uid,
    supabase_user_id: supabaseUserId,
    email,
    provider: isGoogle ? "google" : "email",
    password_reset_required: !isGoogle
  }, { onConflict: "firebase_uid" });

  // Preserve verified role on profiles table
  const allowedRoles = new Set(["student", "placement_officer", "super_admin"]);
  const role = allowedRoles.has(legacyUser.role) ? legacyUser.role : "student";
  await admin.from("profiles").upsert({
    id: supabaseUserId,
    email,
    display_name: displayName,
    role,
    email_verified: Boolean(legacyUser.emailVerified),
    provider: isGoogle ? "google" : "email"
  }, { onConflict: "id" });

  return {
    supabaseUserId,
    email,
    provider: isGoogle ? "google" : "email",
    passwordResetRequired: !isGoogle,
    created
  };
}

async function runMigration() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.input) {
    console.error("Error: provide --input=<path-to-firebase-export.json>");
    process.exit(1);
  }

  const resolvedInput = path.resolve(process.cwd(), args.input);
  if (!fs.existsSync(resolvedInput)) {
    console.error(`Error: input file not found: ${resolvedInput}`);
    process.exit(1);
  }

  const payload = JSON.parse(fs.readFileSync(resolvedInput, "utf8"));
  const supabaseUrl = String(process.env.SUPABASE_URL || "").trim();
  const serviceKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

  if (!args.dryRun && (!supabaseUrl || !serviceKey)) {
    console.error("Error: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in environment for live migration.");
    process.exit(1);
  }

  const admin = !args.dryRun
    ? createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
    : null;

  const uidMap = new Map();
  const report = {
    mode: args.dryRun ? "dry-run" : "live",
    users_processed: 0,
    users_created: 0,
    users_needing_password_reset: 0,
    student_profiles_migrated: 0,
    roadmaps_migrated: 0,
    saved_courses_migrated: 0,
    course_enrollments_migrated: 0,
    resumes_metadata_migrated: 0,
    recommendations_migrated: 0,
    job_descriptions_migrated: 0,
    interviews_migrated: 0,
    skipped: []
  };

  // 1. Migrate Users & Build UID Mapping
  for (const legacyUser of payload.users || []) {
    const res = await resolveOrCreateSupabaseUser(admin, legacyUser, args);
    if (res.skipped) {
      report.skipped.push({ type: "user", legacyId: legacyUser.uid, reason: res.reason });
      continue;
    }
    uidMap.set(legacyUser.uid, res.supabaseUserId);
    report.users_processed += 1;
    if (res.created) report.users_created += 1;
    if (res.passwordResetRequired) report.users_needing_password_reset += 1;
  }

  const mapUid = (legacyUid) => uidMap.get(legacyUid) || (isUuid(legacyUid) ? legacyUid : null);

  // 2. Migrate Student Profiles
  for (const sp of payload.student_profiles || []) {
    const userId = mapUid(sp.ownerUid || sp.uid || sp.id);
    if (!userId) {
      report.skipped.push({ type: "student_profile", legacyId: sp.ownerUid || sp.id, reason: "Unmapped Firebase UID" });
      continue;
    }
    if (!args.dryRun) {
      const { error } = await admin.from("student_profiles").upsert({
        user_id: userId,
        full_name: sp.fullName || "Student",
        college_name: sp.college || "",
        degree: sp.degree || "",
        department_name: sp.department || "",
        study_year: String(sp.studyYear || ""),
        graduation_year: sp.graduationYear ? Number(sp.graduationYear) : null,
        interests: sp.interests || ""
      }, { onConflict: "user_id" });
      if (error) throw new Error(`student_profiles error (${userId}): ${error.message}`);
    }
    report.student_profiles_migrated += 1;
  }

  // 3. Migrate Roadmaps
  for (const rm of payload.roadmaps || []) {
    const userId = mapUid(rm.ownerUid);
    if (!userId) {
      report.skipped.push({ type: "roadmap", legacyId: rm.roadmap_id || rm.id, reason: "Unmapped Firebase UID" });
      continue;
    }
    const id = isUuid(rm.roadmap_id) ? rm.roadmap_id : deterministicUuid("roadmap", rm.roadmap_id || rm.id || crypto.randomUUID());
    if (!args.dryRun) {
      const { error } = await admin.from("roadmaps").upsert({
        id,
        user_id: userId,
        path_id: rm.path_id || null,
        career_domain: rm.career_domain || "Software Development",
        career_path: rm.career_path || rm.career_domain || "Learning Roadmap",
        category: rm.category || "Programming",
        difficulty: rm.difficulty || "intermediate",
        status: rm.status || "active",
        generation_source: rm.generation_source || "predefined",
        generation_model: rm.generation_model || null,
        duration: rm.duration || "90_days",
        duration_label: rm.duration_label || "90-day plan",
        duration_days: Number(rm.duration_days) || 90,
        weekly_study_hours: Number(rm.weekly_study_hours) || 8,
        progress_percentage: Number(rm.progress?.percentage) || 0,
        payload: { ...rm, roadmap_id: id }
      }, { onConflict: "id" });
      if (error) throw new Error(`roadmaps error (${id}): ${error.message}`);
    }
    report.roadmaps_migrated += 1;
  }

  // 4. Migrate Saved Courses
  for (const sc of payload.saved_courses || []) {
    const userId = mapUid(sc.ownerUid);
    if (!userId || !sc.course_id) continue;
    if (!args.dryRun) {
      await admin.from("saved_courses").upsert({
        user_id: userId,
        course_id: sc.course_id
      }, { onConflict: "user_id,course_id" });
    }
    report.saved_courses_migrated += 1;
  }

  // 5. Migrate Course Enrollments
  for (const en of payload.course_enrollments || []) {
    const userId = mapUid(en.ownerUid);
    if (!userId || !en.course_id) continue;
    if (!args.dryRun) {
      await admin.from("course_enrollments").upsert({
        user_id: userId,
        course_id: en.course_id,
        status: en.status || "in_progress",
        progress_percentage: Number(en.progress_percentage) || 0,
        linked_roadmap_ids: Array.isArray(en.linked_roadmap_ids) ? en.linked_roadmap_ids : [],
        started_at: en.started_at || null,
        completed_at: en.completed_at || null,
        last_viewed_at: en.last_viewed_at || null
      }, { onConflict: "user_id,course_id" });
    }
    report.course_enrollments_migrated += 1;
  }

  // 6. Migrate Resume / File Metadata (updates users/{oldUid}/... reference to mapped user_id)
  for (const f of payload.resumes || []) {
    const userId = mapUid(f.ownerUid);
    if (!userId) continue;
    const id = isUuid(f.file_id || f.id) ? (f.file_id || f.id) : deterministicUuid("file", f.file_id || f.id || crypto.randomUUID());
    const bucket = f.category === "certificates"
      ? "careergo-certificates"
      : f.category === "learning-materials"
        ? "careergo-learning-materials"
        : (f.category === "course-thumbnails" || f.category === "assets")
          ? "careergo-assets"
          : "careergo-resumes";
    const storagePath = String(f.storagePath || `users/${userId}/resumes/${id}-${f.originalName || "resume.pdf"}`)
      .replace(`users/${f.ownerUid}/`, `users/${userId}/`);
    if (!args.dryRun) {
      await admin.from("resumes").upsert({
        id,
        user_id: userId,
        category: f.category || "resumes",
        original_name: f.originalName || "document",
        title: f.title || f.originalName || "document",
        description: f.description || "",
        content_type: f.contentType || "application/pdf",
        size_bytes: Number(f.size) || 0,
        bucket,
        storage_path: storagePath,
        storage_provider: "supabase"
      }, { onConflict: "id" });
    }
    report.resumes_metadata_migrated += 1;
  }

  // 7. Migrate Recommendations, Job Descriptions, Interviews
  for (const rec of payload.recommendations || []) {
    const userId = mapUid(rec.ownerUid);
    if (!userId) continue;
    const id = isUuid(rec.recommendation_id) ? rec.recommendation_id : deterministicUuid("rec", rec.recommendation_id || crypto.randomUUID());
    if (!args.dryRun) {
      await admin.from("recommendations").upsert({
        id,
        user_id: userId,
        recommendations: rec.recommendations || [],
        generated_at: rec.generated_at || new Date().toISOString()
      }, { onConflict: "id" });
    }
    report.recommendations_migrated += 1;
  }

  for (const jd of payload.job_descriptions || []) {
    const userId = mapUid(jd.ownerUid);
    if (!userId) continue;
    const id = isUuid(jd.analysis_id) ? jd.analysis_id : deterministicUuid("jd", jd.analysis_id || crypto.randomUUID());
    if (!args.dryRun) {
      await admin.from("job_descriptions").upsert({
        id,
        user_id: userId,
        job_title: jd.job_title || "Target Role",
        description: jd.description || "",
        analysis: { ...jd, analysis_id: id },
        analyzed_at: jd.analyzed_at || new Date().toISOString()
      }, { onConflict: "id" });
    }
    report.job_descriptions_migrated += 1;
  }

  for (const iv of payload.interviews || []) {
    const userId = mapUid(iv.ownerUid);
    if (!userId) continue;
    const id = isUuid(iv.interview_id) ? iv.interview_id : deterministicUuid("iv", iv.interview_id || crypto.randomUUID());
    if (!args.dryRun) {
      await admin.from("interviews").upsert({
        id,
        user_id: userId,
        career_domain: iv.category || iv.career_domain || "technical",
        difficulty: iv.difficulty || "intermediate",
        status: iv.status || "in_progress",
        questions: iv.questions || [],
        answers: iv.answers || [],
        overall_score: iv.report?.overall_score ?? iv.overall_score ?? null,
        summary: {
          category: iv.category || "technical",
          question_count: iv.question_count || (iv.questions ? iv.questions.length : 0),
          answered_count: iv.answered_count || 0,
          current_question_number: iv.current_question_number ?? null,
          report: iv.report || null
        }
      }, { onConflict: "id" });
    }
    report.interviews_migrated += 1;
  }

  console.log(JSON.stringify(report, null, 2));
}

runMigration().catch((error) => {
  console.error("Migration failed:", error.message);
  process.exit(1);
});
