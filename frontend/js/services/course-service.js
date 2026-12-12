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

export function listCourses(user, filters = {}) {
  return authenticatedApiRequest(
    user,
    `/api/v1/courses${buildQuery(filters)}`
  );
}

export function getCourse(user, courseId) {
  return authenticatedApiRequest(
    user,
    `/api/v1/courses/${encodeURIComponent(courseId)}`
  );
}

export function saveCourse(user, courseId) {
  return authenticatedApiRequest(
    user,
    `/api/v1/courses/${encodeURIComponent(courseId)}/save`,
    {
      method: "POST"
    }
  );
}

export function unsaveCourse(user, courseId) {
  return authenticatedApiRequest(
    user,
    `/api/v1/courses/${encodeURIComponent(courseId)}/save`,
    {
      method: "DELETE"
    }
  );
}

export function updateCourseProgress(user, courseId, update) {
  return authenticatedApiRequest(
    user,
    `/api/v1/courses/${encodeURIComponent(courseId)}/progress`,
    {
      method: "POST",
      body: JSON.stringify(update)
    }
  );
}

export function getMyLearning(user) {
  return authenticatedApiRequest(user, "/api/v1/my-learning");
}
