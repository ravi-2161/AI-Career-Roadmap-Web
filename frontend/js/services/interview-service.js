import { authenticatedApiRequest } from "./api-service.js";

export function createInterview(user, request) {
  return authenticatedApiRequest(user, "/api/v1/interviews", {
    method: "POST",
    body: JSON.stringify(request)
  });
}

export function listInterviews(user, limit = 20) {
  return authenticatedApiRequest(
    user,
    `/api/v1/interviews?limit=${encodeURIComponent(limit)}`
  );
}

export function getInterview(user, interviewId) {
  return authenticatedApiRequest(
    user,
    `/api/v1/interviews/${encodeURIComponent(interviewId)}`
  );
}

export function submitInterviewAnswer(user, interviewId, request) {
  return authenticatedApiRequest(
    user,
    `/api/v1/interviews/${encodeURIComponent(interviewId)}/answers`,
    {
      method: "POST",
      body: JSON.stringify(request)
    }
  );
}

export function completeInterview(user, interviewId) {
  return authenticatedApiRequest(
    user,
    `/api/v1/interviews/${encodeURIComponent(interviewId)}/complete`,
    { method: "POST" }
  );
}

export function deleteInterview(user, interviewId) {
  return authenticatedApiRequest(
    user,
    `/api/v1/interviews/${encodeURIComponent(interviewId)}`,
    { method: "DELETE" }
  );
}
