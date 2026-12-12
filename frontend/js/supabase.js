import { Capacitor } from "@capacitor/core";
import { loadSupabasePublicConfig } from "./supabase-config.js";

const SUPABASE_ESM_CDN = "https://esm.sh/@supabase/supabase-js@2";

export const isNativePlatform = Capacitor.isNativePlatform();

let supabaseClient = null;
let supabaseConfigured = false;
let supabaseInitError = null;
let publicConfig = {
  configured: false,
  supabaseUrl: "",
  supabaseAnonKey: "",
  googleAuthEnabled: true,
  androidRedirectUrl: "com.careeros.aicareerroadmap://auth/callback"
};
let initPromise = null;
let currentNormalizedUser = null;

export function normalizeSupabaseUser(rawUser, session = null) {
  if (!rawUser || !rawUser.id) return null;
  const meta = rawUser.user_metadata || {};
  const displayName = String(
    meta.display_name || meta.full_name || meta.name || (rawUser.email ? rawUser.email.split("@")[0] : "Student")
  ).trim();
  const photoURL = typeof meta.avatar_url === "string"
    ? meta.avatar_url
    : (typeof meta.picture === "string" ? meta.picture : null);

  async function getAccessToken(forceRefresh = false) {
    if (!supabaseClient) {
      throw new Error("Supabase client is not initialized.");
    }
    if (forceRefresh) {
      const { data, error } = await supabaseClient.auth.refreshSession();
      if (!error && data?.session?.access_token) {
        return data.session.access_token;
      }
    }
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) {
      throw new Error(error.message || "Could not retrieve Supabase session.");
    }
    const token = data?.session?.access_token || session?.access_token || null;
    if (!token) {
      throw new Error("Your session has expired. Please sign in again.");
    }
    return token;
  }

  return {
    id: rawUser.id,
    uid: rawUser.id,
    email: rawUser.email || null,
    displayName,
    photoURL,
    emailVerified: Boolean(rawUser.email_confirmed_at || rawUser.confirmed_at),
    provider: rawUser.app_metadata?.provider || "email",
    raw: rawUser,
    getAccessToken,
    getIdToken: getAccessToken
  };
}

function getSafeAuthStorage() {
  try {
    const probeKey = "__careergo_storage_probe__";
    window.localStorage.setItem(probeKey, "1");
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    const memory = new Map();
    return {
      getItem: (key) => (memory.has(key) ? memory.get(key) : null),
      setItem: (key, value) => { memory.set(key, String(value)); },
      removeItem: (key) => { memory.delete(key); }
    };
  }
}

async function loadSupabaseSdk() {
  if (globalThis.supabase && typeof globalThis.supabase.createClient === "function") {
    return globalThis.supabase;
  }

  // Primary: load same-origin UMD bundle served by Express (/vendor/supabase.js)
  try {
    await new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-supabase-sdk="local"]');
      if (existing) {
        if (globalThis.supabase?.createClient) return resolve();
        if (existing.dataset.loadFailed === "true") {
          existing.remove();
        } else {
          existing.addEventListener("load", () => resolve(), { once: true });
          existing.addEventListener("error", () => {
            existing.dataset.loadFailed = "true";
            reject(new Error("Local Supabase SDK script failed to load."));
          }, { once: true });
          return;
        }
      }
      const script = document.createElement("script");
      script.src = "/vendor/supabase.js";
      script.async = true;
      script.dataset.supabaseSdk = "local";
      script.onload = () => resolve();
      script.onerror = () => {
        script.dataset.loadFailed = "true";
        reject(new Error("Local Supabase SDK script failed to load."));
      };
      document.head.appendChild(script);
    });
    if (globalThis.supabase && typeof globalThis.supabase.createClient === "function") {
      return globalThis.supabase;
    }
  } catch {
    // Fall through to ESM CDN fallback
  }

  // Secondary fallback: ESM CDN (for standalone static/Capacitor bundles without /vendor/supabase.js)
  const mod = await import(SUPABASE_ESM_CDN);
  if (typeof mod?.createClient === "function") {
    return mod;
  }
  throw new Error("Could not load Supabase JavaScript SDK.");
}

export async function initSupabase() {
  if (supabaseClient && supabaseConfigured) return supabaseClient;
  if (initPromise) return initPromise;
  initPromise = (async () => {
    try {
      publicConfig = await loadSupabasePublicConfig();
      if (!publicConfig.configured) {
        supabaseConfigured = false;
        supabaseClient = null;
        supabaseInitError = publicConfig.error || null;
        initPromise = null;
        return null;
      }

      const sdk = await loadSupabaseSdk();
      const authOptions = {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: "pkce",
        storageKey: "careergo-supabase-auth",
        storage: getSafeAuthStorage()
      };
      if (typeof sdk.processLock === "function") {
        // Avoid navigator.locks deadlocks/SecurityError inside cross-origin preview iframes
        authOptions.lock = sdk.processLock;
      }

      supabaseClient = sdk.createClient(publicConfig.supabaseUrl, publicConfig.supabaseAnonKey, {
        auth: authOptions
      });
      supabaseConfigured = true;
      supabaseInitError = null;

      try {
        const { data } = await supabaseClient.auth.getSession();
        currentNormalizedUser = data?.session?.user
          ? normalizeSupabaseUser(data.session.user, data.session)
          : null;
      } catch (sessionErr) {
        console.warn("Could not restore prior Supabase session:", sessionErr);
        currentNormalizedUser = null;
      }

      return supabaseClient;
    } catch (error) {
      supabaseConfigured = false;
      supabaseClient = null;
      supabaseInitError = error;
      initPromise = null;
      console.error("Supabase initialization failed:", error);
      return null;
    }
  })();
  return initPromise;
}

export async function retrySupabaseInit() {
  initPromise = null;
  supabaseClient = null;
  supabaseConfigured = false;
  supabaseInitError = null;
  return initSupabase();
}

export function getSupabaseClient() {
  return supabaseClient;
}

export function isSupabaseConfigured() {
  return supabaseConfigured && Boolean(supabaseClient);
}

export function getSupabaseInitializationError() {
  return supabaseInitError;
}

export function getPublicAuthSettings() {
  return { ...publicConfig };
}

export function getCurrentNormalizedUser() {
  return currentNormalizedUser;
}

export function setCurrentNormalizedUser(user) {
  currentNormalizedUser = user || null;
}

export async function handleSupabaseAuthCallbackUrl(callbackUrl) {
  const client = await initSupabase();
  if (!client || typeof callbackUrl !== "string" || !callbackUrl.trim()) {
    return null;
  }
  const parsed = new URL(callbackUrl);
  const code = parsed.searchParams.get("code");
  if (code) {
    const { data, error } = await client.auth.exchangeCodeForSession(code);
    if (error) throw error;
    const normalized = data?.user ? normalizeSupabaseUser(data.user, data.session) : null;
    setCurrentNormalizedUser(normalized);
    return normalized;
  }

  const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ""));
  const accessToken = hashParams.get("access_token");
  const refreshToken = hashParams.get("refresh_token");
  if (accessToken && refreshToken) {
    const { data, error } = await client.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken
    });
    if (error) throw error;
    const normalized = data?.user ? normalizeSupabaseUser(data.user, data.session) : null;
    setCurrentNormalizedUser(normalized);
    return normalized;
  }
  return null;
}
