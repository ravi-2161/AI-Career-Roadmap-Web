import { authenticatedApiRequest } from "./api-service.js";

export async function getStudentProfile(user) {
  const response = await authenticatedApiRequest(user, "/api/v1/profile");
  return response?.profile || null;
}

export async function saveStudentProfile(user, profile) {
  return authenticatedApiRequest(user, "/api/v1/profile", {
    method: "PUT",
    body: JSON.stringify(profile)
  });
}

export async function listOwnResumes(user) {
  const response = await authenticatedApiRequest(user, "/api/v1/resumes");
  return Array.isArray(response?.items) ? response.items : [];
}
