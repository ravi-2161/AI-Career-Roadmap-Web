import { db, firestoreSdk } from "../firebase.js";

const STUDENT_PROFILES = "student_profiles";
const RESUMES = "resumes";

function requireFirestore() {
  if (!db || !firestoreSdk) {
    throw new Error("Firebase Firestore is not configured or available.");
  }
  return db;
}

export async function getStudentProfile(user) {
  const database = requireFirestore();
  const snapshot = await firestoreSdk.getDoc(
    firestoreSdk.doc(database, STUDENT_PROFILES, user.uid)
  );
  return snapshot.exists() ? snapshot.data() : null;
}

export async function saveStudentProfile(user, profile) {
  const database = requireFirestore();
  const userSnapshot = await firestoreSdk.getDoc(
    firestoreSdk.doc(database, "users", user.uid)
  );
  if (!userSnapshot.exists()) {
    throw new Error("Your account is still being set up. Refresh the page and try again.");
  }

  const profileRef = firestoreSdk.doc(database, STUDENT_PROFILES, user.uid);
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
  await firestoreSdk.updateDoc(firestoreSdk.doc(database, "users", user.uid), {
    displayName: profile.fullName,
    updatedAt: firestoreSdk.serverTimestamp()
  });
}

export async function listOwnResumes(user) {
  const database = requireFirestore();
  const results = await firestoreSdk.getDocs(
    firestoreSdk.query(
      firestoreSdk.collection(database, RESUMES),
      firestoreSdk.where("ownerUid", "==", user.uid),
      firestoreSdk.limit(50)
    )
  );
  return results.docs.map((snapshot) => ({ id: snapshot.id, ...snapshot.data() }));
}

