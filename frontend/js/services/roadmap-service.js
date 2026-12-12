import { authenticatedApiRequest } from "./api-service.js";

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).trim() !== "" && value !== "all") {
      qs.set(key, String(value).trim());
    }
  }
  const str = qs.toString();
  return str ? `?${str}` : "";
}

export function analyzeSkillGap(user, request) {
  return authenticatedApiRequest(user, "/api/v1/skill-gaps/analyze", {
    method: "POST",
    body: JSON.stringify(request)
  });
}

export function listRoadmapCatalog(user, filters = {}) {
  return authenticatedApiRequest(
    user,
    `/api/v1/roadmaps/catalog${buildQuery(filters)}`
  );
}

export function getRoadmapCatalogPath(user, pathId) {
  return authenticatedApiRequest(
    user,
    `/api/v1/roadmaps/catalog/${encodeURIComponent(pathId)}`
  );
}

export function createRoadmap(user, request) {
  return authenticatedApiRequest(user, "/api/v1/roadmaps", {
    method: "POST",
    body: JSON.stringify(request)
  });
}

export function listRoadmaps(user, limit = 20, status = "all") {
  return authenticatedApiRequest(
    user,
    `/api/v1/roadmaps${buildQuery({ limit, status })}`
  );
}

export function getRoadmap(user, roadmapId) {
  return authenticatedApiRequest(
    user,
    `/api/v1/roadmaps/${encodeURIComponent(roadmapId)}`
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

export function updateRoadmapStatus(user, roadmapId, status) {
  return authenticatedApiRequest(
    user,
    `/api/v1/roadmaps/${encodeURIComponent(roadmapId)}/progress`,
    {
      method: "PATCH",
      body: JSON.stringify({ status })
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

export function deleteRoadmap(user, roadmapId) {
  return authenticatedApiRequest(
    user,
    `/api/v1/roadmaps/${encodeURIComponent(roadmapId)}`,
    {
      method: "DELETE"
    }
  );
}

export function archiveRoadmap(user, roadmapId) {
  return authenticatedApiRequest(
    user,
    `/api/v1/roadmaps/${encodeURIComponent(roadmapId)}?archive=true`,
    {
      method: "DELETE"
    }
  );
}
