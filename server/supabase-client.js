const { createClient } = require("@supabase/supabase-js");

let cachedAdminClient = null;
let cachedAdminSig = null;

function getSupabaseUrl() {
  const url = String(
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  ).trim();
  return /^https?:\/\//i.test(url) ? url.replace(/\/+$/, "") : "";
}

function getSupabaseAnonKey() {
  return String(
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  ).trim();
}

function getSupabaseServiceRoleKey() {
  return String(
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ""
  ).trim();
}

function isSupabaseConfigured() {
  return Boolean(getSupabaseUrl() && getSupabaseAnonKey());
}

function isSupabaseAdminConfigured() {
  return Boolean(getSupabaseUrl() && getSupabaseServiceRoleKey());
}

function getPublicSupabaseConfig() {
  const supabaseUrl = getSupabaseUrl();
  const supabaseAnonKey = getSupabaseAnonKey();
  return {
    configured: Boolean(supabaseUrl && supabaseAnonKey),
    supabaseUrl,
    supabaseAnonKey,
    googleAuthEnabled: process.env.SUPABASE_GOOGLE_AUTH_ENABLED !== "false",
    androidRedirectUrl: String(
      process.env.ANDROID_AUTH_REDIRECT_URL || "com.careeros.aicareerroadmap://auth/callback"
    ).trim()
  };
}

/**
 * Creates a request-scoped Supabase client authenticated with the user's verified
 * Supabase access token so PostgreSQL Row Level Security (RLS) policies are enforced.
 */
function createSupabaseUserClient(accessToken) {
  const url = getSupabaseUrl();
  const anonKey = getSupabaseAnonKey();
  if (!url || !anonKey) {
    return null;
  }
  const headers = {};
  if (typeof accessToken === "string" && accessToken.trim()) {
    headers.Authorization = `Bearer ${accessToken.trim()}`;
  }
  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    },
    global: { headers }
  });
}

/**
 * Returns the server-only Supabase administrative client (service_role key).
 * Must NEVER be exposed to frontend code or used to bypass student authorization checks.
 */
function getSupabaseAdminClient() {
  const url = getSupabaseUrl();
  const serviceKey = getSupabaseServiceRoleKey();
  if (!url || !serviceKey) {
    return null;
  }
  const sig = `${url}|${serviceKey.length}`;
  if (cachedAdminClient && cachedAdminSig === sig) {
    return cachedAdminClient;
  }
  cachedAdminClient = createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  });
  cachedAdminSig = sig;
  return cachedAdminClient;
}

function getSupabaseConfigDiagnostics() {
  const rawUrl = String(
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  ).trim();
  const validUrl = getSupabaseUrl();
  const anonKey = getSupabaseAnonKey();
  const serviceKey = getSupabaseServiceRoleKey();

  const diagnostics = [];
  if (!rawUrl) {
    diagnostics.push("SUPABASE_URL is missing from the server environment.");
  } else if (!validUrl) {
    diagnostics.push("SUPABASE_URL must be a valid http(s):// URL.");
  }
  if (!anonKey) {
    diagnostics.push("SUPABASE_ANON_KEY is missing from the server environment.");
  } else if (anonKey.length < 15) {
    diagnostics.push("SUPABASE_ANON_KEY looks unusually short; verify the anon/publishable key in Supabase Settings > API.");
  }
  if (!serviceKey) {
    diagnostics.push("SUPABASE_SERVICE_ROLE_KEY is not set. Private storage signed URLs and admin operations require it.");
  }

  return {
    configured: Boolean(validUrl && anonKey),
    adminConfigured: Boolean(validUrl && serviceKey),
    env: {
      supabaseUrlPresent: Boolean(rawUrl),
      supabaseUrlValid: Boolean(validUrl),
      supabaseAnonKeyPresent: Boolean(anonKey),
      supabaseServiceRoleKeyPresent: Boolean(serviceKey),
      googleAuthEnabled: process.env.SUPABASE_GOOGLE_AUTH_ENABLED !== "false"
    },
    diagnostics
  };
}

async function checkSupabaseHealth() {
  const config = getSupabaseConfigDiagnostics();
  const result = {
    status: "ok",
    checkedAt: new Date().toISOString(),
    configured: config.configured,
    adminConfigured: config.adminConfigured,
    env: config.env,
    auth: { reachable: false, googleProviderEnabled: null, error: null },
    database: { reachable: false, profilesTableReady: false, coursesTableReady: false, error: null },
    storage: { checked: false, reachable: false, missingBuckets: [], publicBucketsWarning: [], error: null },
    diagnostics: [...config.diagnostics]
  };

  if (!config.configured) {
    result.status = "unconfigured";
    return result;
  }

  const supabaseUrl = getSupabaseUrl();
  const anonKey = getSupabaseAnonKey();

  // 1. Auth health & provider check (using anon/publishable key only)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: anonKey },
      signal: controller.signal
    });
    clearTimeout(timer);
    if (resp.ok) {
      const settings = await resp.json().catch(() => ({}));
      result.auth.reachable = true;
      if (settings && typeof settings === "object" && settings.external && typeof settings.external === "object") {
        result.auth.googleProviderEnabled = Boolean(settings.external.google);
        if (result.env.googleAuthEnabled && !result.auth.googleProviderEnabled) {
          result.diagnostics.push("Google OAuth provider is disabled in Supabase Auth settings (enable it under Authentication > Providers > Google).");
        }
      }
    } else {
      result.auth.error = `Auth settings returned HTTP ${resp.status}.`;
      result.diagnostics.push(`Supabase Auth check returned HTTP ${resp.status}. Verify SUPABASE_URL and SUPABASE_ANON_KEY.`);
    }
  } catch (err) {
    result.auth.error = err?.message || "Could not reach Supabase Auth.";
    result.diagnostics.push(`Could not reach Supabase Auth: ${result.auth.error}`);
  }

  // 2. Database schema & connectivity check
  const dbClient = getSupabaseAdminClient() || createSupabaseUserClient(null);
  if (dbClient) {
    try {
      const [profilesCheck, coursesCheck] = await Promise.all([
        dbClient.from("profiles").select("id").limit(1),
        dbClient.from("courses").select("id").limit(1)
      ]);

      const isMissingTable = (err) => {
        if (!err) return false;
        const msg = String(err.message || "").toLowerCase();
        return err.code === "PGRST205" || err.code === "42P01" || msg.includes("schema cache") || msg.includes("does not exist");
      };

      result.database.profilesTableReady = !profilesCheck.error;
      result.database.coursesTableReady = !coursesCheck.error;
      result.database.reachable = !profilesCheck.error || !coursesCheck.error || isMissingTable(profilesCheck.error) || isMissingTable(coursesCheck.error);

      if (isMissingTable(profilesCheck.error) || isMissingTable(coursesCheck.error)) {
        result.database.error = "Required CareerGo tables are missing from Supabase PostgreSQL.";
        result.diagnostics.push("Run supabase/migrations/001_careergo_schema.sql, 002_careergo_rls.sql, and 003_careergo_storage.sql in your Supabase SQL Editor.");
      } else if (profilesCheck.error || coursesCheck.error) {
        const firstErr = profilesCheck.error || coursesCheck.error;
        result.database.error = firstErr.message || "Database check failed.";
        result.diagnostics.push(`Database check error: ${result.database.error}`);
      }
    } catch (err) {
      result.database.error = err?.message || "Could not reach Supabase PostgreSQL.";
      result.diagnostics.push(`Could not reach Supabase PostgreSQL: ${result.database.error}`);
    }
  }

  // 3. Storage buckets check (requires service_role key)
  const admin = getSupabaseAdminClient();
  if (admin) {
    result.storage.checked = true;
    try {
      const { data: bucketList, error } = await admin.storage.listBuckets();
      if (error) {
        result.storage.error = error.message || "Could not list storage buckets.";
        result.diagnostics.push(`Storage check failed: ${result.storage.error}`);
      } else {
        result.storage.reachable = true;
        const expected = [
          process.env.SUPABASE_BUCKET_RESUMES || "careergo-resumes",
          process.env.SUPABASE_BUCKET_CERTIFICATES || "careergo-certificates",
          process.env.SUPABASE_BUCKET_LEARNING_MATERIALS || "careergo-learning-materials",
          process.env.SUPABASE_BUCKET_ASSETS || "careergo-assets"
        ];
        const byName = new Map((bucketList || []).map((b) => [b.name || b.id, b]));
        result.storage.missingBuckets = expected.filter((name) => !byName.has(name));
        result.storage.publicBucketsWarning = expected.filter((name) => byName.get(name)?.public === true);
        if (result.storage.missingBuckets.length) {
          result.diagnostics.push(`Missing private storage buckets: ${result.storage.missingBuckets.join(", ")}. Run 003_careergo_storage.sql.`);
        }
        if (result.storage.publicBucketsWarning.length) {
          result.diagnostics.push(`Security warning: buckets configured as public instead of private: ${result.storage.publicBucketsWarning.join(", ")}.`);
        }
      }
    } catch (err) {
      result.storage.error = err?.message || "Storage check threw an error.";
      result.diagnostics.push(`Storage check error: ${result.storage.error}`);
    }
  }

  if (!result.auth.reachable || (!result.database.reachable && result.database.error)) {
    result.status = "error";
  } else if (result.diagnostics.length > 0) {
    result.status = "degraded";
  } else {
    result.status = "ok";
  }

  return result;
}

module.exports = {
  getSupabaseUrl,
  getSupabaseAnonKey,
  getSupabaseServiceRoleKey,
  isSupabaseConfigured,
  isSupabaseAdminConfigured,
  getPublicSupabaseConfig,
  getSupabaseConfigDiagnostics,
  checkSupabaseHealth,
  createSupabaseUserClient,
  getSupabaseAdminClient
};
