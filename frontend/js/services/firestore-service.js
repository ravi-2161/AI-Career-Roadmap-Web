import { auth, db, firestoreSdk } from "../firebase.js";
import { authenticatedApiRequest } from "./api-service.js";

const STUDENT_PROFILES = "student_profiles";
const RESUMES = "resumes";

const OperationType = Object.freeze({
  CREATE: "create",
  UPDATE: "update",
  DELETE: "delete",
  LIST: "list",
  GET: "get",
  WRITE: "write"
});

function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo: auth?.currentUser?.providerData?.map((provider) => ({
        providerId: provider.providerId,
        email: provider.email
      })) || []
    },
    operationType,
    path
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function getStudentProfile(user) {
  if (db && firestoreSdk) {
    try {
      const snapshot = await firestoreSdk.getDoc(
        firestoreSdk.doc(db, STUDENT_PROFILES, user.uid)
      );
      if (snapshot.exists()) return snapshot.data();
    } catch {
      // Fall back to authenticated backend profile storage if Firestore rules/database are not configured
    }
  }
  const response = await authenticatedApiRequest(user, "/api/v1/profile");
  return response?.profile || null;
}

export async function saveStudentProfile(user, profile) {
  const saved = await authenticatedApiRequest(user, "/api/v1/profile", {
    method: "PUT",
    body: JSON.stringify(profile)
  });

  if (db && firestoreSdk) {
    const profilePath = `${STUDENT_PROFILES}/${user.uid}`;
    try {
      const userSnapshot = await firestoreSdk.getDoc(
        firestoreSdk.doc(db, "users", user.uid)
      );
      if (userSnapshot.exists()) {
        const profileRef = firestoreSdk.doc(db, STUDENT_PROFILES, user.uid);
        const profileSnapshot = await firestoreSdk.getDoc(profileRef);
        const userRecord = userSnapshot.data();
        const record = {
          ...profile,
          ownerUid: user.uid,
          updatedAt: firestoreSdk.serverTimestamp()
        };
        if (userRecord.collegeId) record.collegeId = userRecord.collegeId;
        if (!profileSnapshot.exists()) record.createdAt = firestoreSdk.serverTimestamp();
        await firestoreSdk.setDoc(profileRef, record, { merge: true });
        await firestoreSdk.updateDoc(firestoreSdk.doc(db, "users", user.uid), {
          displayName: profile.fullName,
          updatedAt: firestoreSdk.serverTimestamp()
        });
      }
    } catch (error) {
      // Log structured error if Firestore write fails, while keeping API-saved profile intact
      try {
        handleFirestoreError(error, OperationType.WRITE, profilePath);
      } catch {
        // Already logged
      }
    }
  }
  return saved;
}

export async function listOwnResumes(user) {
  try {
    const response = await authenticatedApiRequest(user, "/api/v1/resumes");
    if (Array.isArray(response?.items)) {
      return response.items;
    }
  } catch {
    // Fall back to Firestore below if API listing fails
  }
  if (!db || !firestoreSdk) {
    return [];
  }
  try {
    const results = await firestoreSdk.getDocs(
      firestoreSdk.query(
        firestoreSdk.collection(db, RESUMES),
        firestoreSdk.where("ownerUid", "==", user.uid),
        firestoreSdk.limit(50)
      )
    );
    return results.docs.map((snapshot) => ({ id: snapshot.id, ...snapshot.data() }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, RESUMES);
  }
}

