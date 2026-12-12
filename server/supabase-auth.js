const {
  createSupabaseUserClient,
  getSupabaseAdminClient,
  isSupabaseConfigured,
  isSupabaseAdminConfigured
} = require("./supabase-client");

async function verifySupabaseAccessToken(accessToken) {
  if (!accessToken || typeof accessToken !== "string") {
    throw new Error("Missing Supabase access token.");
  }

  const userClient = createSupabaseUserClient(accessToken);
  const adminClient = getSupabaseAdminClient();
  if (!userClient && !adminClient) {
    throw new Error("Supabase Authentication is not configured on the server (set SUPABASE_URL and SUPABASE_ANON_KEY or SUPABASE_SERVICE_ROLE_KEY).");
  }

  let data = null;
  let error = null;
  if (userClient) {
    const res = await userClient.auth.getUser(accessToken);
    data = res.data;
    error = res.error;
  }
  if ((!data?.user?.id) && adminClient) {
    const res = await adminClient.auth.getUser(accessToken);
    if (res.data?.user?.id || !error) {
      data = res.data;
      error = res.error;
    }
  }
  if (error || !data?.user?.id) {
    throw new Error(error?.message || "Invalid or expired Supabase session token.");
  }

  const user = data.user;
  const meta = user.user_metadata || {};
  const displayName = String(
    meta.display_name || meta.full_name || meta.name || (user.email ? user.email.split("@")[0] : "Student")
  ).trim().slice(0, 120);

  return {
    id: user.id,
    uid: user.id,
    email: user.email ? user.email.toLowerCase() : null,
    emailVerified: Boolean(user.email_confirmed_at || user.confirmed_at),
    name: displayName,
    picture: typeof meta.avatar_url === "string" ? meta.avatar_url : (typeof meta.picture === "string" ? meta.picture : null),
    provider: user.app_metadata?.provider || "email",
    accessToken
  };
}

async function requireSupabaseAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (!match) {
    return res.status(401).json({ detail: "Sign in with a valid Supabase session token to access this endpoint." });
  }
  const token = match[1].trim();
  if (!token) {
    return res.status(401).json({ detail: "Missing bearer token." });
  }
  try {
    req.identity = await verifySupabaseAccessToken(token);
    req.accessToken = token;
    return next();
  } catch (error) {
    const status = !isSupabaseConfigured() && !isSupabaseAdminConfigured() ? 503 : 401;
    return res.status(status).json({ detail: error?.message || "Authentication failed." });
  }
}

function requireRole(...allowedRoles) {
  const allowed = new Set(allowedRoles);
  return (req, res, next) => {
    const role = req.user?.role;
    if (!role || !allowed.has(role)) {
      return res.status(403).json({
        detail: "You do not have permission to perform this action."
      });
    }
    return next();
  };
}

function requireCollegeOfficer(req, res, next) {
  if (req.user?.role === "super_admin") {
    return next();
  }
  if (req.user?.role === "placement_officer" && req.user?.collegeId) {
    return next();
  }
  return res.status(403).json({
    detail: "Placement officer access requires a verified college assignment."
  });
}

module.exports = {
  verifySupabaseAccessToken,
  requireSupabaseAuth,
  requireRole,
  requireCollegeOfficer
};
