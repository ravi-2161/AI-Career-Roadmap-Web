import { getCurrentNormalizedUser } from "../supabase.js";
import { API_BASE_URL } from "../config.js";
import { authenticatedApiRequest } from "./api-service.js";

function resolveApiUrl(pathOrUrl) {
  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl;
  }
  return `${API_BASE_URL || ""}${pathOrUrl}`;
}

export async function listPrivateFiles(user, { category = "all", limit = 50 } = {}) {
  const params = new URLSearchParams();
  if (category && category !== "all") params.set("category", category);
  if (limit) params.set("limit", String(limit));
  const query = params.toString() ? `?${params.toString()}` : "";
  return authenticatedApiRequest(user, `/api/v1/files${query}`);
}

export async function uploadPrivateFile(user, {
  file,
  category = "learning-materials",
  title = "",
  description = "",
  relatedRoadmapId = "",
  relatedCourseId = ""
} = {}) {
  if (!file) {
    throw new Error("Select a file to upload.");
  }
  const formData = new FormData();
  formData.append("file", file);
  formData.append("category", category);
  if (title) formData.append("title", title);
  if (description) formData.append("description", description);
  if (relatedRoadmapId) formData.append("related_roadmap_id", relatedRoadmapId);
  if (relatedCourseId) formData.append("related_course_id", relatedCourseId);

  return authenticatedApiRequest(user, "/api/v1/files/upload", {
    method: "POST",
    body: formData
  });
}

export async function getPrivateFileDetails(user, fileId) {
  return authenticatedApiRequest(user, `/api/v1/files/${encodeURIComponent(fileId)}`);
}

export async function deletePrivateFile(user, fileId) {
  return authenticatedApiRequest(user, `/api/v1/files/${encodeURIComponent(fileId)}`, {
    method: "DELETE"
  });
}

export async function downloadPrivateFile(user, fileRecord) {
  const activeUser = user || getCurrentNormalizedUser();
  const fileId = fileRecord?.file_id || fileRecord?.id;
  if (!activeUser || !fileId) {
    throw new Error("Sign in to download this private file.");
  }

  // Request a short-lived temporary signed URL from the backend first
  const details = await getPrivateFileDetails(activeUser, fileId);
  if (details?.signed_url) {
    const signedResponse = await fetch(resolveApiUrl(details.signed_url));
    if (signedResponse.ok) {
      return signedResponse.blob();
    }
  }

  // Fallback to authenticated binary download stream through the backend
  const token = typeof activeUser.getAccessToken === "function"
    ? await activeUser.getAccessToken()
    : await activeUser.getIdToken();
  const streamResponse = await fetch(
    resolveApiUrl(`/api/v1/files/${encodeURIComponent(fileId)}?download=1`),
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!streamResponse.ok) {
    throw new Error("Could not download this private file.");
  }
  return streamResponse.blob();
}

export async function downloadPrivateResume(resume) {
  return downloadPrivateFile(getCurrentNormalizedUser(), resume);
}
