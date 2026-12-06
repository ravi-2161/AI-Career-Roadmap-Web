import { storage, storageSdk } from "../firebase.js";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

export async function downloadPrivateResume(resume) {
  if (!storage || !storageSdk) {
    throw new Error("Firebase Storage is not configured or available.");
  }
  if (!resume.storagePath || !resume.storagePath.startsWith(`users/${resume.ownerUid}/documents/`)) {
    throw new Error("This resume does not have a valid private storage path.");
  }
  const fileReference = storageSdk.ref(storage, resume.storagePath);
  const fileData = await storageSdk.getBytes(fileReference, MAX_FILE_SIZE);
  return new Blob([fileData], { type: resume.contentType });
}
