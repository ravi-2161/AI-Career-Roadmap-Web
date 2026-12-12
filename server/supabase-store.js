const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const {
  createSupabaseUserClient,
  getSupabaseAdminClient,
  isSupabaseConfigured,
  isSupabaseAdminConfigured
} = require("./supabase-client");

const LOCAL_DATA_DIR = path.join(__dirname, "..", ".data");
const LOCAL_STORE_FILE = path.join(LOCAL_DATA_DIR, "careergo-supabase-store.json");
const BOOTSTRAP_SUPER_ADMIN_EMAIL = String(
  process.env.BOOTSTRAP_SUPER_ADMIN_EMAIL || "ravimuthu8227@gmail.com"
).trim().toLowerCase();

let persistenceStatus = {
  mode: "uninitialized",
  supabaseConnected: false,
  reason: "Not yet initialized."
};

function emptyLocalState() {
  return {
    colleges: {},
    departments: {},
    profiles: {},
    student_profiles: {},
    career_roles: {},
    skill_catalog: {},
    assessments: {},
    recommendations: {},
    roadmaps: {},
    resources: {},
    courses: {},
    saved_courses: {},
    course_enrollments: {},
    progress_events: {},
    resumes: {},
    job_descriptions: {},
    interviews: {},
    placement_drives: {},
    applications: {},
    training_programs: {},
    training_enrollments: {},
    notifications: {},
    ai_usage: {},
    system_settings: {},
    audit_logs: {},
    firebase_user_migrations: {}
  };
}

function readLocalState() {
  try {
    if (!fs.existsSync(LOCAL_STORE_FILE)) {
      return emptyLocalState();
    }
    const parsed = JSON.parse(fs.readFileSync(LOCAL_STORE_FILE, "utf8"));
    return { ...emptyLocalState(), ...parsed };
  } catch {
    return emptyLocalState();
  }
}

function writeLocalState(state) {
  if (!fs.existsSync(LOCAL_DATA_DIR)) {
    fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true, mode: 0o700 });
  }
  const tmpFile = `${LOCAL_STORE_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), { mode: 0o600 });
  fs.renameSync(tmpFile, LOCAL_STORE_FILE);
}

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function isUuid(value) {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function getDbClient(accessToken, { requireAdmin = false } = {}) {
  if (requireAdmin) {
    return getSupabaseAdminClient();
  }
  if (accessToken && isSupabaseConfigured()) {
    return createSupabaseUserClient(accessToken);
  }
  return getSupabaseAdminClient();
}

async function initSupabaseDatabase() {
  if (!isSupabaseConfigured() && !isSupabaseAdminConfigured()) {
    persistenceStatus = {
      mode: "local-fallback",
      supabaseConnected: false,
      reason: "SUPABASE_URL and Supabase API keys are not configured. Using local file fallback until Supabase credentials are set."
    };
    return persistenceStatus;
  }

  const admin = getSupabaseAdminClient() || createSupabaseUserClient(null);
  try {
    const { error } = await admin.from("courses").select("id").limit(1);
    if (error) {
      persistenceStatus = {
        mode: "supabase-error",
        supabaseConnected: false,
        reason: `Supabase PostgreSQL check failed: ${error.message}`
      };
      return persistenceStatus;
    }
    persistenceStatus = {
      mode: "supabase-postgres",
      supabaseConnected: true,
      reason: "Connected to Supabase PostgreSQL."
    };
    return persistenceStatus;
  } catch (err) {
    persistenceStatus = {
      mode: "supabase-error",
      supabaseConnected: false,
      reason: `Supabase PostgreSQL unreachable: ${err?.message || "unknown error"}`
    };
    return persistenceStatus;
  }
}

function getPersistenceStatus() {
  if (persistenceStatus.mode === "uninitialized") {
    if (!isSupabaseConfigured() && !isSupabaseAdminConfigured()) {
      return {
        mode: "local-fallback",
        supabaseConnected: false,
        reason: "SUPABASE_URL and Supabase API keys are not configured. Using local file fallback until Supabase credentials are set."
      };
    }
  }
  return { ...persistenceStatus };
}

async function ensureCatalogSeeded(courses = [], careerCatalog = []) {
  const admin = getSupabaseAdminClient();
  if (!admin) return false;

  try {
    if (courses.length) {
      const courseRows = courses.map((c) => ({
        id: c.course_id,
        title: c.title,
        provider: c.provider,
        description: c.description || "",
        thumbnail_url: c.thumbnail || null,
        category: c.category,
        skills_covered: Array.isArray(c.skills_covered) ? c.skills_covered : [],
        difficulty: c.difficulty || "Beginner",
        duration: c.duration || "",
        duration_hours: Number(c.duration_hours) || 0,
        pricing: c.pricing || (c.is_free ? "Free" : "Paid"),
        is_free: Boolean(c.is_free),
        prerequisites: Array.isArray(c.prerequisites) ? c.prerequisites : [],
        external_url: c.url,
        related_roadmap_ids: Array.isArray(c.related_roadmap_ids) ? c.related_roadmap_ids : [],
        format: c.format || "Course",
        is_published: c.is_published !== false
      }));
      await admin.from("courses").upsert(courseRows, { onConflict: "id" });
    }

    if (careerCatalog.length) {
      const roleRows = careerCatalog.map((role) => ({
        id: String(role.domain).toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        domain: role.domain,
        title: role.title,
        summary: role.summary || "",
        core_skills: Array.isArray(role.core_skills) ? role.core_skills : [],
        technologies: Array.isArray(role.technologies) ? role.technologies : [],
        growth_outlook: role.growth_outlook || "",
        is_published: true
      }));
      await admin.from("career_roles").upsert(roleRows, { onConflict: "id" });
    }
    return true;
  } catch {
    return false;
  }
}

// --- Profiles & RBAC ---
function mapProfileRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    uid: row.id,
    email: row.email,
    displayName: row.display_name,
    photoURL: row.photo_url || null,
    role: row.role || "student",
    collegeId: row.college_id || null,
    authVersion: row.auth_version || 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function createClassifiedError(internalMessage, statusCode, publicMessage) {
  const err = new Error(internalMessage);
  err.statusCode = statusCode;
  err.publicMessage = publicMessage;
  return err;
}

function classifySupabaseError(error, fallbackContext = "Database request failed") {
  const code = String(error?.code || "").trim();
  const msg = String(error?.message || error || "Unknown database error");
  const lower = msg.toLowerCase();

  if (
    code === "PGRST205" ||
    code === "42P01" ||
    lower.includes("schema cache") ||
    lower.includes("could not find the table") ||
    (lower.includes("relation") && lower.includes("does not exist"))
  ) {
    return createClassifiedError(
      `${fallbackContext}: ${msg}`,
      503,
      "Your Supabase database tables are not set up yet. Run supabase/migrations/001_careergo_schema.sql, 002_careergo_rls.sql, and 003_careergo_storage.sql in your Supabase SQL Editor, then click Retry verification."
    );
  }

  if (
    lower.includes("invalid api key") ||
    lower.includes("apikey") ||
    lower.includes("invalid jwt") ||
    code === "PGRST301"
  ) {
    return createClassifiedError(
      `${fallbackContext}: ${msg}`,
      503,
      "Supabase server keys appear invalid or mismatched. Check SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in your environment settings."
    );
  }

  if (code === "42501" || lower.includes("row-level security") || lower.includes("permission denied")) {
    return createClassifiedError(
      `${fallbackContext}: ${msg}`,
      503,
      "Database security policies blocked profile provisioning. Set SUPABASE_SERVICE_ROLE_KEY on the server and ensure 002_careergo_rls.sql has been applied in Supabase."
    );
  }

  if (lower.includes("fetch failed") || lower.includes("enotfound") || lower.includes("econnrefused") || lower.includes("network")) {
    return createClassifiedError(
      `${fallbackContext}: ${msg}`,
      503,
      "Could not reach the Supabase database from the server. Check SUPABASE_URL and network connectivity."
    );
  }

  return createClassifiedError(
    `${fallbackContext}: ${msg}`,
    500,
    "Could not verify your account profile in the database. Please try again in a moment."
  );
}

async function getOrCreateUserProfile(identity, accessToken) {
  const userId = identity.id || identity.uid;
  const email = (identity.email || `${userId}@users.careergo.local`).toLowerCase();
  const displayName = (String(identity.name || email.split("@")[0] || "Student").trim() || "Student").slice(0, 120);
  const isBootstrappedSuperAdmin = Boolean(
    identity.emailVerified && BOOTSTRAP_SUPER_ADMIN_EMAIL && email === BOOTSTRAP_SUPER_ADMIN_EMAIL
  );

  const admin = getSupabaseAdminClient();
  const userClient = getDbClient(accessToken);

  if (admin || userClient) {
    let activeClient = admin || userClient;
    let usingAdmin = Boolean(admin);

    let readResult = await activeClient.from("profiles").select("*").eq("id", userId).maybeSingle();
    if (readResult.error && usingAdmin && userClient) {
      // If SUPABASE_SERVICE_ROLE_KEY is misconfigured or rejected, fall back to the user's RLS-scoped client
      const fallbackRead = await userClient.from("profiles").select("*").eq("id", userId).maybeSingle();
      if (!fallbackRead.error) {
        readResult = fallbackRead;
        activeClient = userClient;
        usingAdmin = false;
      }
    }

    if (readResult.error) {
      throw classifySupabaseError(readResult.error, "Could not read user profile");
    }

    const existing = readResult.data;
    if (existing) {
      if (isBootstrappedSuperAdmin && existing.role !== "super_admin" && usingAdmin) {
        const { data: promoted } = await activeClient
          .from("profiles")
          .update({ role: "super_admin" })
          .eq("id", userId)
          .select("*")
          .maybeSingle();
        return mapProfileRow(promoted || existing);
      }
      return mapProfileRow(existing);
    }

    const row = {
      id: userId,
      email,
      display_name: displayName,
      photo_url: identity.picture || null,
      // Never attempt to self-insert super_admin through an RLS-scoped user client
      role: usingAdmin && isBootstrappedSuperAdmin ? "super_admin" : "student",
      college_id: null,
      auth_version: 1
    };

    let writeResult = await activeClient
      .from("profiles")
      .upsert(row, { onConflict: "id" })
      .select("*")
      .single();

    if (writeResult.error && usingAdmin && userClient) {
      const userRow = { ...row, role: "student" };
      const fallbackWrite = await userClient
        .from("profiles")
        .upsert(userRow, { onConflict: "id" })
        .select("*")
        .single();
      if (!fallbackWrite.error) {
        writeResult = fallbackWrite;
      }
    }

    // Handle concurrent trigger insert or unique email conflict gracefully
    if (writeResult.error) {
      const retryRead = await activeClient.from("profiles").select("*").eq("id", userId).maybeSingle();
      if (!retryRead.error && retryRead.data) {
        return mapProfileRow(retryRead.data);
      }
      throw classifySupabaseError(writeResult.error, "Could not provision user profile");
    }

    return mapProfileRow(writeResult.data);
  }

  const state = readLocalState();
  const existing = state.profiles[userId];
  if (existing) {
    if (isBootstrappedSuperAdmin && existing.role !== "super_admin") {
      existing.role = "super_admin";
      existing.updated_at = new Date().toISOString();
      writeLocalState(state);
    }
    return mapProfileRow(existing);
  }

  const now = new Date().toISOString();
  const created = {
    id: userId,
    email,
    display_name: displayName,
    photo_url: identity.picture || null,
    role: isBootstrappedSuperAdmin ? "super_admin" : "student",
    college_id: null,
    auth_version: 1,
    created_at: now,
    updated_at: now
  };
  state.profiles[userId] = created;
  writeLocalState(state);
  return mapProfileRow(created);
}

// --- Student Profiles ---
function mapStudentProfileRow(row) {
  if (!row) return null;
  return {
    ownerUid: row.user_id,
    userId: row.user_id,
    collegeId: row.college_id || null,
    fullName: row.full_name,
    college: row.college_name,
    degree: row.degree,
    studyYear: row.study_year,
    graduationYear: row.graduation_year,
    department: row.department_name,
    interests: row.interests || "",
    technicalSkills: row.technical_skills || [],
    experienceSummary: row.experience_summary || "",
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

async function getStudentProfile(userId, accessToken) {
  const client = getDbClient(accessToken);
  if (client) {
    const { data } = await client.from("student_profiles").select("*").eq("user_id", userId).maybeSingle();
    return mapStudentProfileRow(data);
  }
  const state = readLocalState();
  return mapStudentProfileRow(state.student_profiles[userId] || null);
}

async function saveStudentProfile(userId, profile, accessToken) {
  const row = {
    user_id: userId,
    college_id: profile.collegeId || null,
    full_name: profile.fullName,
    college_name: profile.college,
    degree: profile.degree,
    study_year: String(profile.studyYear),
    graduation_year: Number(profile.graduationYear),
    department_name: profile.department,
    interests: profile.interests || "",
    technical_skills: Array.isArray(profile.technicalSkills) ? profile.technicalSkills : [],
    experience_summary: profile.experienceSummary || ""
  };
  const client = getDbClient(accessToken);
  if (client) {
    const { data, error } = await client
      .from("student_profiles")
      .upsert(row, { onConflict: "user_id" })
      .select("*")
      .single();
    if (error) throw new Error(`Could not save student profile: ${error.message}`);
    await client.from("profiles").update({ display_name: profile.fullName }).eq("id", userId);
    return mapStudentProfileRow(data);
  }

  const state = readLocalState();
  const now = new Date().toISOString();
  const prev = state.student_profiles[userId];
  const saved = {
    ...row,
    created_at: prev?.created_at || now,
    updated_at: now
  };
  state.student_profiles[userId] = saved;
  if (state.profiles[userId]) {
    state.profiles[userId].display_name = profile.fullName;
    state.profiles[userId].updated_at = now;
  }
  writeLocalState(state);
  return mapStudentProfileRow(saved);
}

// --- Roadmaps ---
function mapRoadmapRowToApi(row) {
  if (!row) return null;
  return {
    roadmap_id: row.id,
    path_id: row.path_id || null,
    source_roadmap_id: row.source_roadmap_id || null,
    status: row.status || "active",
    generation_source: row.generation_source || "predefined",
    generation_model: row.generation_model || null,
    generation_notice: row.generation_notice || null,
    career_domain: row.career_domain,
    career_path: row.career_path,
    category: row.category || "Programming",
    difficulty: row.difficulty || "Beginner",
    prerequisites: row.prerequisites || [],
    technologies: row.technologies || [],
    duration: row.duration || "90_days",
    duration_label: row.duration_label || "90-day plan",
    duration_days: row.duration_days || 90,
    weekly_study_hours: row.weekly_study_hours || 8,
    overview: row.overview || "",
    skill_gap_analysis: row.skill_gap_analysis || {},
    stages: row.stages || [],
    weekly_plans: row.weekly_plans || [],
    projects: row.projects || [],
    certifications: row.certifications || [],
    recommended_course_ids: row.recommended_course_ids || [],
    progress: row.progress || { percentage: row.progress_percentage || 0 },
    generated_at: row.generated_at || row.created_at,
    updated_at: row.updated_at
  };
}

function mapApiRoadmapToRow(userId, roadmap) {
  const id = isUuid(roadmap.roadmap_id) ? roadmap.roadmap_id : crypto.randomUUID();
  return {
    id,
    user_id: userId,
    path_id: roadmap.path_id || null,
    source_roadmap_id: isUuid(roadmap.source_roadmap_id) ? roadmap.source_roadmap_id : null,
    status: roadmap.status || "active",
    generation_source: roadmap.generation_source || "predefined",
    generation_model: roadmap.generation_model || null,
    generation_notice: roadmap.generation_notice || null,
    career_domain: roadmap.career_domain || "Software Development",
    career_path: roadmap.career_path || roadmap.career_domain || "Career Path",
    category: roadmap.category || "Programming",
    difficulty: roadmap.difficulty || "Beginner",
    duration: roadmap.duration || "90_days",
    duration_label: roadmap.duration_label || "90-day plan",
    duration_days: Number(roadmap.duration_days) || 90,
    weekly_study_hours: Number(roadmap.weekly_study_hours) || 8,
    overview: roadmap.overview || "",
    prerequisites: Array.isArray(roadmap.prerequisites) ? roadmap.prerequisites : [],
    technologies: Array.isArray(roadmap.technologies) ? roadmap.technologies : [],
    skill_gap_analysis: roadmap.skill_gap_analysis || {},
    stages: Array.isArray(roadmap.stages) ? roadmap.stages : [],
    weekly_plans: Array.isArray(roadmap.weekly_plans) ? roadmap.weekly_plans : [],
    projects: Array.isArray(roadmap.projects) ? roadmap.projects : [],
    certifications: Array.isArray(roadmap.certifications) ? roadmap.certifications : [],
    recommended_course_ids: Array.isArray(roadmap.recommended_course_ids) ? roadmap.recommended_course_ids : [],
    progress: roadmap.progress || { percentage: 0 },
    progress_percentage: Number(roadmap.progress?.percentage) || 0,
    generated_at: roadmap.generated_at || new Date().toISOString()
  };
}

async function saveRoadmap(userId, roadmap, accessToken) {
  const row = mapApiRoadmapToRow(userId, roadmap);
  const client = getDbClient(accessToken);
  if (client) {
    const { data, error } = await client
      .from("roadmaps")
      .upsert(row, { onConflict: "id" })
      .select("*")
      .single();
    if (error) throw new Error(`Could not save roadmap: ${error.message}`);
    return mapRoadmapRowToApi(data);
  }
  const state = readLocalState();
  const now = new Date().toISOString();
  const prev = state.roadmaps[row.id];
  const saved = { ...row, created_at: prev?.created_at || now, updated_at: now };
  state.roadmaps[row.id] = saved;
  writeLocalState(state);
  return mapRoadmapRowToApi(clone(saved));
}

async function listRoadmapsByOwner(userId, { limit = 20, status = "all" } = {}, accessToken) {
  const client = getDbClient(accessToken);
  if (client) {
    let query = client
      .from("roadmaps")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(limit);
    if (status && status !== "all") {
      query = query.eq("status", status);
    }
    const { data, error } = await query;
    if (error) throw new Error(`Could not list roadmaps: ${error.message}`);
    return (data || []).map(mapRoadmapRowToApi);
  }
  const state = readLocalState();
  let rows = Object.values(state.roadmaps).filter((r) => r && r.user_id === userId);
  if (status && status !== "all") {
    rows = rows.filter((r) => (r.status || "active") === status);
  }
  rows.sort((a, b) => String(b.updated_at || "").localeCompare(String(a.updated_at || "")));
  return rows.slice(0, limit).map((r) => mapRoadmapRowToApi(clone(r)));
}

async function getRoadmapByOwner(userId, roadmapId, accessToken) {
  const client = getDbClient(accessToken);
  if (client) {
    if (!isUuid(roadmapId)) return null;
    const { data } = await client
      .from("roadmaps")
      .select("*")
      .eq("id", roadmapId)
      .eq("user_id", userId)
      .maybeSingle();
    return mapRoadmapRowToApi(data);
  }
  const state = readLocalState();
  const row = state.roadmaps[roadmapId];
  if (!row || row.user_id !== userId) return null;
  return mapRoadmapRowToApi(clone(row));
}

async function deleteRoadmapByOwner(userId, roadmapId, accessToken) {
  const client = getDbClient(accessToken);
  if (client) {
    if (!isUuid(roadmapId)) return false;
    const { data, error } = await client
      .from("roadmaps")
      .delete()
      .eq("id", roadmapId)
      .eq("user_id", userId)
      .select("id");
    if (error) throw new Error(`Could not delete roadmap: ${error.message}`);
    return Boolean(data && data.length > 0);
  }
  const state = readLocalState();
  const row = state.roadmaps[roadmapId];
  if (!row || row.user_id !== userId) return false;
  delete state.roadmaps[roadmapId];
  writeLocalState(state);
  return true;
}

// --- Saved Courses & Course Enrollments ---
async function listSavedCoursesByOwner(userId, accessToken) {
  const client = getDbClient(accessToken);
  if (client) {
    const { data, error } = await client
      .from("saved_courses")
      .select("*")
      .eq("user_id", userId)
      .order("saved_at", { ascending: false });
    if (error) throw new Error(`Could not list saved courses: ${error.message}`);
    return (data || []).map((row) => ({ course_id: row.course_id, saved_at: row.saved_at }));
  }
  const state = readLocalState();
  return Object.values(state.saved_courses)
    .filter((r) => r && r.user_id === userId)
    .sort((a, b) => String(b.saved_at || "").localeCompare(String(a.saved_at || "")))
    .map((r) => ({ course_id: r.course_id, saved_at: r.saved_at }));
}

async function saveCourseForOwner(userId, courseId, accessToken) {
  const now = new Date().toISOString();
  const client = getDbClient(accessToken);
  if (client) {
    const { data, error } = await client
      .from("saved_courses")
      .upsert({ user_id: userId, course_id: courseId, saved_at: now }, { onConflict: "user_id,course_id" })
      .select("*")
      .single();
    if (error) throw new Error(`Could not save course: ${error.message}`);
    return { course_id: data.course_id, saved_at: data.saved_at };
  }
  const state = readLocalState();
  const key = `${userId}__${courseId}`;
  state.saved_courses[key] = { user_id: userId, course_id: courseId, saved_at: now };
  writeLocalState(state);
  return { course_id: courseId, saved_at: now };
}

async function unsaveCourseForOwner(userId, courseId, accessToken) {
  const client = getDbClient(accessToken);
  if (client) {
    await client.from("saved_courses").delete().eq("user_id", userId).eq("course_id", courseId);
    return true;
  }
  const state = readLocalState();
  delete state.saved_courses[`${userId}__${courseId}`];
  writeLocalState(state);
  return true;
}

function mapEnrollmentRow(row) {
  if (!row) return null;
  return {
    course_id: row.course_id,
    status: row.status || "not_started",
    progress_percentage: Number(row.progress_percentage) || 0,
    started_at: row.started_at || null,
    completed_at: row.completed_at || null,
    last_viewed_at: row.last_viewed_at || null,
    updated_at: row.updated_at || null
  };
}

async function listCourseEnrollmentsByOwner(userId, accessToken) {
  const client = getDbClient(accessToken);
  if (client) {
    const { data, error } = await client
      .from("course_enrollments")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false });
    if (error) throw new Error(`Could not list enrollments: ${error.message}`);
    return (data || []).map(mapEnrollmentRow);
  }
  const state = readLocalState();
  return Object.values(state.course_enrollments)
    .filter((r) => r && r.user_id === userId)
    .sort((a, b) => String(b.updated_at || "").localeCompare(String(a.updated_at || "")))
    .map(mapEnrollmentRow);
}

async function getCourseEnrollmentByOwner(userId, courseId, accessToken) {
  const client = getDbClient(accessToken);
  if (client) {
    const { data } = await client
      .from("course_enrollments")
      .select("*")
      .eq("user_id", userId)
      .eq("course_id", courseId)
      .maybeSingle();
    return mapEnrollmentRow(data);
  }
  const state = readLocalState();
  return mapEnrollmentRow(state.course_enrollments[`${userId}__${courseId}`] || null);
}

async function upsertCourseEnrollmentForOwner(userId, courseId, patch, accessToken) {
  const existing = await getCourseEnrollmentByOwner(userId, courseId, accessToken);
  const now = new Date().toISOString();
  const nextStatus = patch.status || existing?.status || "not_started";
  const row = {
    user_id: userId,
    course_id: courseId,
    status: nextStatus,
    progress_percentage: patch.progress_percentage !== undefined
      ? Number(patch.progress_percentage)
      : (nextStatus === "completed" ? 100 : (nextStatus === "in_progress" ? Math.max(existing?.progress_percentage || 0, 25) : 0)),
    started_at: patch.started_at || existing?.started_at || (nextStatus !== "not_started" ? now : null),
    completed_at: nextStatus === "completed" ? (patch.completed_at || existing?.completed_at || now) : null,
    last_viewed_at: patch.last_viewed_at || existing?.last_viewed_at || now
  };

  const client = getDbClient(accessToken);
  if (client) {
    const { data, error } = await client
      .from("course_enrollments")
      .upsert(row, { onConflict: "user_id,course_id" })
      .select("*")
      .single();
    if (error) throw new Error(`Could not update enrollment: ${error.message}`);
    return mapEnrollmentRow(data);
  }
  const state = readLocalState();
  const saved = { ...row, updated_at: now };
  state.course_enrollments[`${userId}__${courseId}`] = saved;
  writeLocalState(state);
  return mapEnrollmentRow(saved);
}

// --- Progress Events ---
async function recordProgressEvent(userId, event, accessToken) {
  const row = {
    id: crypto.randomUUID(),
    user_id: userId,
    event_type: event.event_type || "activity",
    target_type: event.target_type || "general",
    target_id: String(event.target_id || ""),
    title: String(event.title || "Learning activity"),
    metadata: event.metadata || {}
  };
  const client = getDbClient(accessToken);
  if (client) {
    await client.from("progress_events").insert(row);
    return row;
  }
  const state = readLocalState();
  const saved = { ...row, created_at: new Date().toISOString() };
  state.progress_events[row.id] = saved;
  writeLocalState(state);
  return saved;
}

async function listProgressEventsByOwner(userId, limit = 25, accessToken) {
  const client = getDbClient(accessToken);
  if (client) {
    const { data } = await client
      .from("progress_events")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);
    return data || [];
  }
  const state = readLocalState();
  return Object.values(state.progress_events)
    .filter((r) => r && r.user_id === userId)
    .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")))
    .slice(0, limit);
}

// --- File Metadata (resumes table — metadata & Supabase Storage paths only, NEVER binary bytes) ---
function mapFileRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    file_id: row.id,
    ownerUid: row.user_id,
    userId: row.user_id,
    category: row.category || "resumes",
    originalName: row.original_name,
    title: row.title || row.original_name,
    description: row.description || "",
    contentType: row.content_type,
    size: Number(row.size_bytes) || 0,
    bucket: row.storage_bucket,
    storagePath: row.storage_path,
    storage_provider: row.storage_provider || "supabase",
    related_roadmap_id: row.related_roadmap_id || null,
    related_course_id: row.related_course_id || null,
    analysis: row.analysis || null,
    createdAt: row.created_at,
    created_at: row.created_at,
    updatedAt: row.updated_at,
    updated_at: row.updated_at
  };
}

async function saveFileMetadata(userId, metadata, accessToken) {
  const id = isUuid(metadata.file_id || metadata.id) ? (metadata.file_id || metadata.id) : crypto.randomUUID();
  const row = {
    id,
    user_id: userId,
    category: metadata.category || "resumes",
    original_name: metadata.originalName || metadata.original_name || "file",
    title: metadata.title || metadata.originalName || "file",
    description: metadata.description || "",
    content_type: metadata.contentType || metadata.content_type || "application/octet-stream",
    size_bytes: Number(metadata.size || metadata.size_bytes) || 1,
    storage_bucket: metadata.bucket || metadata.storage_bucket || "careergo-learning-materials",
    storage_path: metadata.storagePath || metadata.storage_path,
    storage_provider: metadata.storage_provider || "supabase",
    related_roadmap_id: isUuid(metadata.related_roadmap_id) ? metadata.related_roadmap_id : null,
    related_course_id: metadata.related_course_id || null,
    analysis: metadata.analysis || null
  };

  const client = getDbClient(accessToken);
  if (client) {
    const { data, error } = await client
      .from("resumes")
      .upsert(row, { onConflict: "id" })
      .select("*")
      .single();
    if (error) throw new Error(`Could not save file metadata: ${error.message}`);
    return mapFileRow(data);
  }
  const state = readLocalState();
  const now = new Date().toISOString();
  const prev = state.resumes[id];
  const saved = { ...row, created_at: prev?.created_at || now, updated_at: now };
  state.resumes[id] = saved;
  writeLocalState(state);
  return mapFileRow(clone(saved));
}

async function listFilesByOwner(userId, { category = "all", limit = 50 } = {}, accessToken) {
  const client = getDbClient(accessToken);
  if (client) {
    let query = client
      .from("resumes")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (category && category !== "all") {
      query = query.eq("category", category);
    }
    const { data, error } = await query;
    if (error) throw new Error(`Could not list files: ${error.message}`);
    return (data || []).map(mapFileRow);
  }
  const state = readLocalState();
  let rows = Object.values(state.resumes).filter((r) => r && r.user_id === userId);
  if (category && category !== "all") {
    rows = rows.filter((r) => r.category === category);
  }
  rows.sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
  return rows.slice(0, limit).map((r) => mapFileRow(clone(r)));
}

async function getFileByOwner(userId, fileId, accessToken) {
  const client = getDbClient(accessToken);
  if (client) {
    if (!isUuid(fileId)) return null;
    const { data } = await client
      .from("resumes")
      .select("*")
      .eq("id", fileId)
      .eq("user_id", userId)
      .maybeSingle();
    return mapFileRow(data);
  }
  const state = readLocalState();
  const row = state.resumes[fileId];
  if (!row || row.user_id !== userId) return null;
  return mapFileRow(clone(row));
}

async function getFileRecordForSignedVerification(fileId) {
  const admin = getSupabaseAdminClient();
  if (admin) {
    if (!isUuid(fileId)) return null;
    const { data } = await admin.from("resumes").select("*").eq("id", fileId).maybeSingle();
    return mapFileRow(data);
  }
  const state = readLocalState();
  return mapFileRow(clone(state.resumes[fileId] || null));
}

async function deleteFileMetadataByOwner(userId, fileId, accessToken) {
  const client = getDbClient(accessToken);
  if (client) {
    if (!isUuid(fileId)) return false;
    const { data, error } = await client
      .from("resumes")
      .delete()
      .eq("id", fileId)
      .eq("user_id", userId)
      .select("id");
    if (error) throw new Error(`Could not delete file metadata: ${error.message}`);
    return Boolean(data && data.length > 0);
  }
  const state = readLocalState();
  const row = state.resumes[fileId];
  if (!row || row.user_id !== userId) return false;
  delete state.resumes[fileId];
  writeLocalState(state);
  return true;
}

// --- Recommendations, Job Descriptions, Interviews, Applications ---
async function saveRecommendation(userId, record, accessToken) {
  const id = isUuid(record.recommendation_id) ? record.recommendation_id : crypto.randomUUID();
  const row = {
    id,
    user_id: userId,
    student_profile_snapshot: record.student_profile_snapshot || {},
    recommendations: record.recommendations || [],
    generation_source: record.generation_source || "deterministic",
    generated_at: record.generated_at || new Date().toISOString()
  };
  const client = getDbClient(accessToken);
  if (client) {
    const { data, error } = await client.from("recommendations").upsert(row, { onConflict: "id" }).select("*").single();
    if (error) throw new Error(`Could not save recommendation: ${error.message}`);
    return { ...record, recommendation_id: data.id, generated_at: data.generated_at };
  }
  const state = readLocalState();
  state.recommendations[id] = { ...record, id, recommendation_id: id, user_id: userId, generated_at: row.generated_at };
  writeLocalState(state);
  return clone({ ...record, recommendation_id: id, generated_at: row.generated_at });
}

async function listRecommendationsByOwner(userId, limit = 20, accessToken) {
  const client = getDbClient(accessToken);
  if (client) {
    const { data } = await client
      .from("recommendations")
      .select("*")
      .eq("user_id", userId)
      .order("generated_at", { ascending: false })
      .limit(limit);
    return (data || []).map((row) => ({
      recommendation_id: row.id,
      student_profile_snapshot: row.student_profile_snapshot,
      recommendations: row.recommendations,
      generation_source: row.generation_source,
      generated_at: row.generated_at
    }));
  }
  const state = readLocalState();
  return Object.values(state.recommendations)
    .filter((r) => r && r.user_id === userId)
    .sort((a, b) => String(b.generated_at || "").localeCompare(String(a.generated_at || "")))
    .slice(0, limit)
    .map(({ user_id: _u, id: _i, ...rest }) => clone(rest));
}

async function saveJobDescription(userId, analysis, accessToken) {
  const id = isUuid(analysis.analysis_id) ? analysis.analysis_id : crypto.randomUUID();
  const row = {
    id,
    user_id: userId,
    resume_id: isUuid(analysis.resume_id) ? analysis.resume_id : null,
    job_title: analysis.job_title || "Target Role",
    description: analysis.description || "",
    analysis,
    analyzed_at: analysis.analyzed_at || new Date().toISOString()
  };
  const client = getDbClient(accessToken);
  if (client) {
    const { data, error } = await client.from("job_descriptions").upsert(row, { onConflict: "id" }).select("*").single();
    if (error) throw new Error(`Could not save job analysis: ${error.message}`);
    return { ...(data.analysis || {}), analysis_id: data.id, analyzed_at: data.analyzed_at };
  }
  const state = readLocalState();
  state.job_descriptions[id] = { ...row, analysis: { ...analysis, analysis_id: id } };
  writeLocalState(state);
  return clone({ ...analysis, analysis_id: id });
}

async function listJobDescriptionsByOwner(userId, limit = 20, accessToken) {
  const client = getDbClient(accessToken);
  if (client) {
    const { data } = await client
      .from("job_descriptions")
      .select("*")
      .eq("user_id", userId)
      .order("analyzed_at", { ascending: false })
      .limit(limit);
    return (data || []).map((row) => ({ ...(row.analysis || {}), analysis_id: row.id, analyzed_at: row.analyzed_at }));
  }
  const state = readLocalState();
  return Object.values(state.job_descriptions)
    .filter((r) => r && r.user_id === userId)
    .sort((a, b) => String(b.analyzed_at || "").localeCompare(String(a.analyzed_at || "")))
    .slice(0, limit)
    .map((row) => clone({ ...(row.analysis || {}), analysis_id: row.id }));
}

async function deleteJobDescriptionByOwner(userId, analysisId, accessToken) {
  const client = getDbClient(accessToken);
  if (client) {
    if (!isUuid(analysisId)) return false;
    const { data } = await client.from("job_descriptions").delete().eq("id", analysisId).eq("user_id", userId).select("id");
    return Boolean(data && data.length > 0);
  }
  const state = readLocalState();
  const row = state.job_descriptions[analysisId];
  if (!row || row.user_id !== userId) return false;
  delete state.job_descriptions[analysisId];
  writeLocalState(state);
  return true;
}

function mapInterviewRow(row) {
  const meta = row.summary && typeof row.summary === "object" ? row.summary : {};
  const questions = Array.isArray(row.questions) ? row.questions : [];
  const answeredCount = Number.isInteger(meta.answered_count)
    ? meta.answered_count
    : questions.filter((q) => Boolean(q && q.answer)).length;
  const questionCount = Number.isInteger(meta.question_count) ? meta.question_count : questions.length;
  return {
    interview_id: row.id,
    category: meta.category || row.career_domain || "technical",
    career_domain: row.career_domain || meta.category || "technical",
    difficulty: row.difficulty || "intermediate",
    question_count: questionCount,
    answered_count: answeredCount,
    current_question_number: meta.current_question_number !== undefined ? meta.current_question_number : null,
    status: row.status || "in_progress",
    questions,
    answers: Array.isArray(row.answers) ? row.answers : [],
    overall_score: row.overall_score ?? meta.report?.overall_score ?? null,
    report: meta.report || null,
    started_at: row.started_at,
    completed_at: row.completed_at,
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

async function saveInterview(userId, session, accessToken) {
  const id = isUuid(session.interview_id) ? session.interview_id : crypto.randomUUID();
  const row = {
    id,
    user_id: userId,
    career_domain: session.category || session.career_domain || "technical",
    difficulty: session.difficulty || "intermediate",
    status: session.status || "in_progress",
    questions: session.questions || [],
    answers: session.answers || [],
    overall_score: session.report?.overall_score ?? session.overall_score ?? null,
    summary: {
      category: session.category || session.career_domain || "technical",
      question_count: session.question_count ?? (session.questions ? session.questions.length : 0),
      answered_count: session.answered_count ?? 0,
      current_question_number: session.current_question_number ?? null,
      report: session.report || null
    },
    started_at: session.started_at || session.created_at || new Date().toISOString(),
    completed_at: session.report?.completed_at || session.completed_at || null
  };
  const client = getDbClient(accessToken);
  if (client) {
    const { data, error } = await client.from("interviews").upsert(row, { onConflict: "id" }).select("*").single();
    if (error) throw new Error(`Could not save interview: ${error.message}`);
    return mapInterviewRow(data);
  }
  const state = readLocalState();
  const now = new Date().toISOString();
  state.interviews[id] = { ...session, id, interview_id: id, user_id: userId, updated_at: now };
  writeLocalState(state);
  return clone({ ...session, interview_id: id, updated_at: now });
}

async function listInterviewsByOwner(userId, limit = 20, accessToken) {
  const client = getDbClient(accessToken);
  if (client) {
    const { data } = await client
      .from("interviews")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);
    return (data || []).map(mapInterviewRow);
  }
  const state = readLocalState();
  return Object.values(state.interviews)
    .filter((r) => r && r.user_id === userId)
    .sort((a, b) => String(b.updated_at || b.started_at || "").localeCompare(String(a.updated_at || a.started_at || "")))
    .slice(0, limit)
    .map(({ user_id: _u, id: _i, ...rest }) => clone(rest));
}

async function getInterviewByOwner(userId, interviewId, accessToken) {
  const client = getDbClient(accessToken);
  if (client) {
    if (!isUuid(interviewId)) return null;
    const { data } = await client.from("interviews").select("*").eq("id", interviewId).eq("user_id", userId).maybeSingle();
    if (!data) return null;
    return mapInterviewRow(data);
  }
  const state = readLocalState();
  const row = state.interviews[interviewId];
  if (!row || row.user_id !== userId) return null;
  const { user_id: _u, id: _i, ...rest } = row;
  return clone(rest);
}

async function deleteInterviewByOwner(userId, interviewId, accessToken) {
  const client = getDbClient(accessToken);
  if (client) {
    if (!isUuid(interviewId)) return false;
    const { data } = await client.from("interviews").delete().eq("id", interviewId).eq("user_id", userId).select("id");
    return Boolean(data && data.length > 0);
  }
  const state = readLocalState();
  const row = state.interviews[interviewId];
  if (!row || row.user_id !== userId) return false;
  delete state.interviews[interviewId];
  writeLocalState(state);
  return true;
}

// --- Student Applications (Replaces old in-memory studentApplicationsStore Map) ---
async function listApplicationsByOwner(userId, accessToken) {
  const client = getDbClient(accessToken);
  if (client) {
    const { data } = await client
      .from("applications")
      .select("*")
      .eq("user_id", userId)
      .order("applied_at", { ascending: false });
    return data || [];
  }
  const state = readLocalState();
  return Object.values(state.applications)
    .filter((r) => r && r.user_id === userId)
    .sort((a, b) => String(b.applied_at || "").localeCompare(String(a.applied_at || "")));
}

// --- AI Usage & Audit Logs (Server-only Admin Client) ---
async function recordAiUsage({ userId, feature, model, status = "success", latencyMs = null, metadata = {} }) {
  const row = {
    id: crypto.randomUUID(),
    user_id: isUuid(userId) ? userId : null,
    feature,
    model,
    status,
    latency_ms: latencyMs,
    metadata
  };
  const admin = getSupabaseAdminClient();
  if (admin) {
    try {
      await admin.from("ai_usage").insert(row);
    } catch {
      // Non-fatal telemetry log
    }
    return row;
  }
  const state = readLocalState();
  state.ai_usage[row.id] = { ...row, created_at: new Date().toISOString() };
  writeLocalState(state);
  return row;
}

async function recordAuditLog({ actorId, action, targetType, targetId = null, metadata = {} }) {
  const row = {
    id: crypto.randomUUID(),
    actor_id: isUuid(actorId) ? actorId : null,
    action,
    target_type: targetType,
    target_id: targetId ? String(targetId) : null,
    metadata
  };
  const admin = getSupabaseAdminClient();
  if (admin) {
    try {
      await admin.from("audit_logs").insert(row);
    } catch {
      // Non-fatal audit log
    }
    return row;
  }
  const state = readLocalState();
  state.audit_logs[row.id] = { ...row, created_at: new Date().toISOString() };
  writeLocalState(state);
  return row;
}

module.exports = {
  initSupabaseDatabase,
  getPersistenceStatus,
  ensureCatalogSeeded,
  getOrCreateUserProfile,
  getStudentProfile,
  saveStudentProfile,
  saveRoadmap,
  listRoadmapsByOwner,
  getRoadmapByOwner,
  deleteRoadmapByOwner,
  listSavedCoursesByOwner,
  saveCourseForOwner,
  unsaveCourseForOwner,
  listCourseEnrollmentsByOwner,
  getCourseEnrollmentByOwner,
  upsertCourseEnrollmentForOwner,
  recordProgressEvent,
  listProgressEventsByOwner,
  saveFileMetadata,
  listFilesByOwner,
  getFileByOwner,
  getFileRecordForSignedVerification,
  deleteFileMetadataByOwner,
  saveRecommendation,
  listRecommendationsByOwner,
  saveJobDescription,
  listJobDescriptionsByOwner,
  deleteJobDescriptionByOwner,
  saveInterview,
  listInterviewsByOwner,
  getInterviewByOwner,
  deleteInterviewByOwner,
  listApplicationsByOwner,
  recordAiUsage,
  recordAuditLog
};
