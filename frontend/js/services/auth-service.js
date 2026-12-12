import {
  getPublicAuthSettings,
  getSupabaseClient,
  getSupabaseInitializationError,
  initSupabase,
  isNativePlatform,
  isSupabaseConfigured,
  normalizeSupabaseUser,
  setCurrentNormalizedUser
} from "../supabase.js";

async function requireSupabaseAuthClient() {
  const client = getSupabaseClient() || await initSupabase();
  if (!client) {
    if (getSupabaseInitializationError()) {
      throw new Error("Supabase could not connect. Check your internet connection and Supabase environment settings.");
    }
    throw new Error("Supabase Authentication is not configured yet. Set SUPABASE_URL and SUPABASE_ANON_KEY on the server.");
  }
  return client;
}

function getWebRedirectUrl() {
  return `${window.location.origin}/`;
}

function getAuthRedirectUrl() {
  if (isNativePlatform) {
    return getPublicAuthSettings().androidRedirectUrl || "com.careeros.aicareerroadmap://auth/callback";
  }
  return getWebRedirectUrl();
}

export function listenToAuth(callback, onPasswordRecovery = null) {
  let unsubscribe = () => {};
  let active = true;

  void initSupabase().then(async (client) => {
    if (!active) return;
    if (!client) {
      callback(null, "UNCONFIGURED");
      return;
    }

    const { data: sessionData } = await client.auth.getSession();
    if (!active) return;
    const initialUser = sessionData?.session?.user
      ? normalizeSupabaseUser(sessionData.session.user, sessionData.session)
      : null;
    setCurrentNormalizedUser(initialUser);
    callback(initialUser, "INITIAL_SESSION");

    const { data } = client.auth.onAuthStateChange((event, session) => {
      const normalized = session?.user ? normalizeSupabaseUser(session.user, session) : null;
      setCurrentNormalizedUser(normalized);
      if (event === "PASSWORD_RECOVERY" && typeof onPasswordRecovery === "function") {
        onPasswordRecovery(normalized);
      }
      callback(normalized, event);
    });
    unsubscribe = () => data?.subscription?.unsubscribe();
  });

  return () => {
    active = false;
    unsubscribe();
  };
}

export async function signIn(email, password) {
  const client = await requireSupabaseAuthClient();
  const { data, error } = await client.auth.signInWithPassword({
    email: String(email || "").trim(),
    password: String(password || "")
  });
  if (error) throw error;
  const user = normalizeSupabaseUser(data.user, data.session);
  setCurrentNormalizedUser(user);
  return { user, session: data.session };
}

export async function signInWithGoogle() {
  const client = await requireSupabaseAuthClient();
  const redirectTo = getAuthRedirectUrl();

  if (isNativePlatform) {
    const { data, error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        skipBrowserRedirect: true,
        queryParams: {
          prompt: "select_account"
        }
      }
    });
    if (error) throw error;
    if (!data?.url) {
      throw new Error("Could not create the Supabase Google sign-in URL.");
    }
    const { Browser } = await import("@capacitor/browser");
    await Browser.open({ url: data.url });
    return { redirected: true, native: true };
  }

  const { data, error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      queryParams: {
        prompt: "select_account"
      }
    }
  });
  if (error) throw error;
  return { redirected: true, url: data?.url || null };
}

export async function registerAccount(email, password, displayName) {
  const client = await requireSupabaseAuthClient();
  const cleanName = String(displayName || "").trim();
  const { data, error } = await client.auth.signUp({
    email: String(email || "").trim(),
    password: String(password || ""),
    options: {
      emailRedirectTo: getAuthRedirectUrl(),
      data: {
        display_name: cleanName,
        full_name: cleanName
      }
    }
  });
  if (error) throw error;
  const user = data?.session?.user ? normalizeSupabaseUser(data.session.user, data.session) : null;
  if (user) {
    setCurrentNormalizedUser(user);
  }
  return {
    user,
    session: data.session || null,
    needsEmailVerification: Boolean(data?.user && !data?.session)
  };
}

export async function sendPasswordReset(email) {
  const client = await requireSupabaseAuthClient();
  const { error } = await client.auth.resetPasswordForEmail(String(email || "").trim(), {
    redirectTo: getAuthRedirectUrl()
  });
  if (error) throw error;
  return true;
}

export async function updateAccountPassword(newPassword) {
  const client = await requireSupabaseAuthClient();
  const { error } = await client.auth.updateUser({
    password: String(newPassword || "")
  });
  if (error) throw error;
  return true;
}

export async function signOut() {
  const client = await requireSupabaseAuthClient();
  const { error } = await client.auth.signOut();
  setCurrentNormalizedUser(null);
  if (error) throw error;
  return true;
}

export async function updateAccountProfile(_user, displayName) {
  const client = await requireSupabaseAuthClient();
  const cleanName = String(displayName || "").trim();
  const { data, error } = await client.auth.updateUser({
    data: {
      display_name: cleanName,
      full_name: cleanName
    }
  });
  if (error) throw error;
  if (data?.user) {
    const normalized = normalizeSupabaseUser(data.user);
    setCurrentNormalizedUser(normalized);
  }
}

export function isAuthAvailable() {
  return isSupabaseConfigured();
}
