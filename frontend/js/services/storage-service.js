import { auth, storage, storageSdk } from "../firebase.js";
import { API_BASE_URL } from "../config.js";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

export async function downloadPrivateResume(resume) {
  if (auth?.currentUser && API_BASE_URL && resume?.id) {
    const token = await auth.currentUser.getIdToken();
    const response = await fetch(
      `${API_BASE_URL}/api/v1/resumes/${encodeURIComponent(resume.id)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (response.ok) {
      return response.blob();
    }
  }
  if (!storage || !storageSdk) {
    throw new Error("Resume storage is not available.");
  }
  if (!resume.storagePath || !resume.storagePath.startsWith(`users/${resume.ownerUid}/documents/`)) {
    throw new Error("This resume does not have a valid private storage path.");
  }
  const fileReference = storageSdk.ref(storage, resume.storagePath);
  const fileData = await storageSdk.getBytes(fileReference, MAX_FILE_SIZE);
  return new Blob([fileData], { type: resume.contentType });
}
