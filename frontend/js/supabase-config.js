import { API_BASE_URL } from "./config.js";

// Optional static public overrides (leave blank to load automatically from /api/v1/public-config).
// NEVER put SUPABASE_SERVICE_ROLE_KEY or any secret key in this file.
export const supabasePublicDefaults = {
  supabaseUrl: "",
  supabaseAnonKey: "",
  googleAuthEnabled: true,
  androidRedirectUrl: "com.careeros.aicareerroadmap://auth/callback"
};

function isValidPublicConfig(cfg) {
  return Boolean(
    cfg &&
    typeof cfg.supabaseUrl === "string" &&
    /^https?:\/\//i.test(cfg.supabaseUrl.trim()) &&
    typeof cfg.supabaseAnonKey === "string" &&
    cfg.supabaseAnonKey.trim().length > 10
  );
}

export async function loadSupabasePublicConfig() {
  if (isValidPublicConfig(supabasePublicDefaults)) {
    return {
      configured: true,
      supabaseUrl: supabasePublicDefaults.supabaseUrl.trim().replace(/\/+$/, ""),
      supabaseAnonKey: supabasePublicDefaults.supabaseAnonKey.trim(),
      googleAuthEnabled: supabasePublicDefaults.googleAuthEnabled !== false,
      androidRedirectUrl: supabasePublicDefaults.androidRedirectUrl
    };
  }

  const base = API_BASE_URL || window.location.origin;
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 10000) : null;
    try {
      const response = await fetch(`${base}/api/v1/public-config`, {
        cache: "no-store",
        signal: controller ? controller.signal : undefined
      });
      if (timer) clearTimeout(timer);
      if (!response.ok) {
        throw new Error(`Public config endpoint returned HTTP ${response.status}.`);
      }
      const payload = await response.json();
      if (isValidPublicConfig(payload)) {
        return {
          configured: true,
          supabaseUrl: payload.supabaseUrl.trim().replace(/\/+$/, ""),
          supabaseAnonKey: payload.supabaseAnonKey.trim(),
          googleAuthEnabled: payload.googleAuthEnabled !== false,
          androidRedirectUrl: payload.androidRedirectUrl || supabasePublicDefaults.androidRedirectUrl
        };
      }
      return {
        configured: false,
        supabaseUrl: "",
        supabaseAnonKey: "",
        googleAuthEnabled: payload?.googleAuthEnabled !== false,
        androidRedirectUrl: payload?.androidRedirectUrl || supabasePublicDefaults.androidRedirectUrl
      };
    } catch (error) {
      if (timer) clearTimeout(timer);
      lastError = error;
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
    }
  }
  return {
    configured: false,
    supabaseUrl: "",
    supabaseAnonKey: "",
    googleAuthEnabled: true,
    androidRedirectUrl: supabasePublicDefaults.androidRedirectUrl,
    error: lastError
  };
}
