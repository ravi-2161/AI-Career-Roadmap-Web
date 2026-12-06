import { authenticatedApiRequest } from "./api-service.js";

export function analyzeResume(user, resumeId, careerDomains) {
  return authenticatedApiRequest(
    user,
    `/api/v1/resumes/${encodeURIComponent(resumeId)}/analyze`,
    {
      method: "POST",
      body: JSON.stringify({ career_domains: careerDomains })
    }
  );
}

export function analyzeJobDescription(user, request) {
  return authenticatedApiRequest(user, "/api/v1/job-descriptions/analyze", {
    method: "POST",
    body: JSON.stringify(request)
  });
}

export function listJobDescriptions(user, limit = 20) {
  return authenticatedApiRequest(
    user,
    `/api/v1/job-descriptions?limit=${encodeURIComponent(limit)}`
  );
}

export function deleteJobDescription(user, analysisId) {
  return authenticatedApiRequest(
    user,
    `/api/v1/job-descriptions/${encodeURIComponent(analysisId)}`,
    { method: "DELETE" }
  );
}
