import { API_BASE_URL, API_CONFIGURATION_ERROR } from "../config.js";
import { authenticatedApiRequest } from "./api-service.js";

export function placementApiRequest(user, path, method = "GET", payload) {
  const options = { method };
  if (payload !== undefined) options.body = JSON.stringify(payload);
  return authenticatedApiRequest(user, path, options);
}

export async function downloadPlacementReport(user, path) {
  if (!user) throw new Error("Sign in before exporting a placement report.");
  if (!API_BASE_URL) throw new Error(API_CONFIGURATION_ERROR || "The CareerGo API origin is not configured.");
  const token = typeof user.getAccessToken === "function"
    ? await user.getAccessToken()
    : await user.getIdToken();
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error("Could not reach the CareerGo backend. Check your internet connection and try again.");
    }
    throw error;
  }
  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(errorBody.detail || `The report export failed with status ${response.status}.`);
  }

  const disposition = response.headers.get("Content-Disposition") || "";
  const filename = disposition.match(/filename="([^"]+)"/i)?.[1] || "placement-report";
  const objectUrl = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
