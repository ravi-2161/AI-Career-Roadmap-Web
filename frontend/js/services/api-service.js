import {
  API_BASE_URL,
  API_CONFIGURATION_ERROR
} from "../config.js";

async function resolveAccessToken(user, forceRefresh = false) {
  if (typeof user?.getAccessToken === "function") {
    return user.getAccessToken(forceRefresh);
  }
  if (typeof user?.getIdToken === "function") {
    return user.getIdToken(forceRefresh);
  }
  throw new Error("Sign in with a valid Supabase session before requesting this service.");
}

export async function authenticatedApiRequest(user, path, options = {}) {
  if (!user) {
    throw new Error("Sign in before requesting this service.");
  }
  if (!API_BASE_URL) {
    throw new Error(API_CONFIGURATION_ERROR || "The CareerGo API origin is not configured.");
  }
  const token = await resolveAccessToken(user, false);
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
        ...options.headers,
        Authorization: `Bearer ${token}`
      }
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(
        "Could not reach the CareerGo backend. Check your internet connection and server availability."
      );
    }
    throw error;
  }
  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    const detail = errorBody.detail;
    const message = typeof detail === "string"
      ? detail
      : typeof detail?.message === "string"
        ? [detail.message, ...(Array.isArray(detail.reasons) ? detail.reasons : [])].join(" ")
        : `The API request failed with status ${response.status}.`;
    throw new Error(message);
  }
  return response.status === 204 ? null : response.json();
}

export async function provisionAuthenticatedUser(user) {
  await authenticatedApiRequest(user, "/api/v1/auth/provision", { method: "POST" });
  return authenticatedApiRequest(user, "/api/v1/auth/me");
}

export function deleteResumeFromApi(user, resumeId) {
  return authenticatedApiRequest(
    user,
    `/api/v1/resumes/${encodeURIComponent(resumeId)}`,
    { method: "DELETE" }
  );
}

export function uploadResumeToApi(user, file) {
  const formData = new FormData();
  formData.append("file", file);
  return authenticatedApiRequest(user, "/api/v1/resumes", {
    method: "POST",
    body: formData
  });
}
