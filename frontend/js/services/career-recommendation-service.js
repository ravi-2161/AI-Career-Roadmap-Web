import { authenticatedApiRequest } from "./api-service.js";

export function createCareerRecommendation(user, request) {
  return authenticatedApiRequest(user, "/api/v1/career-recommendations", {
    method: "POST",
    body: JSON.stringify(request)
  });
}

export function listCareerRecommendations(user, limit = 5) {
  return authenticatedApiRequest(
    user,
    `/api/v1/career-recommendations?limit=${encodeURIComponent(limit)}`
  );
}
