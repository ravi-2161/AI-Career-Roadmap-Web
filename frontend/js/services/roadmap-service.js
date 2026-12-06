import { authenticatedApiRequest } from "./api-service.js";

export function analyzeSkillGap(user, request) {
  return authenticatedApiRequest(user, "/api/v1/skill-gaps/analyze", {
    method: "POST",
    body: JSON.stringify(request)
  });
}

export function createRoadmap(user, request) {
  return authenticatedApiRequest(user, "/api/v1/roadmaps", {
    method: "POST",
    body: JSON.stringify(request)
  });
}

export function listRoadmaps(user, limit = 20) {
  return authenticatedApiRequest(
    user,
    `/api/v1/roadmaps?limit=${encodeURIComponent(limit)}`
  );
}

export function updateRoadmapProgress(user, roadmapId, update) {
  return authenticatedApiRequest(
    user,
    `/api/v1/roadmaps/${encodeURIComponent(roadmapId)}/progress`,
    {
      method: "PATCH",
      body: JSON.stringify(update)
    }
  );
}

export function regenerateRoadmap(user, roadmapId, request) {
  return authenticatedApiRequest(
    user,
    `/api/v1/roadmaps/${encodeURIComponent(roadmapId)}/regenerate`,
    {
      method: "POST",
      body: JSON.stringify(request)
    }
  );
}
