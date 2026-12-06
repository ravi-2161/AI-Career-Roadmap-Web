import {
  auth,
  authSdk,
  firebaseInitializationError,
  isNativePlatform,
  isFirebaseConfigured
} from "../firebase.js";

function requireAuth() {
  if (!auth || !authSdk) {
    if (firebaseInitializationError) {
      throw new Error("Firebase could not connect. Check your internet connection and Firebase settings.");
    }
    throw new Error("Add your Firebase Web App settings to frontend/js/firebase-config.js first.");
  }
  return auth;
}

export function listenToAuth(callback) {
  if (!auth || !authSdk) return () => {};
  return authSdk.onAuthStateChanged(auth, callback);
}

export function signIn(email, password) {
  const firebaseAuth = requireAuth();
  return authSdk.signInWithEmailAndPassword(firebaseAuth, email, password);
}

export async function signInWithGoogle() {
  const firebaseAuth = requireAuth();
  if (isNativePlatform) {
    const { FirebaseAuthentication } = await import("@capacitor-firebase/authentication");
    const result = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true });
    const idToken = result.credential?.idToken;
    if (!idToken) {
      throw new Error("Google Sign-In did not return an ID token. Check the Android OAuth configuration.");
    }
    const credential = authSdk.GoogleAuthProvider.credential(idToken);
    return authSdk.signInWithCredential(firebaseAuth, credential);
  }
  const provider = new authSdk.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return authSdk.signInWithPopup(firebaseAuth, provider);
}

export async function registerAccount(email, password, displayName) {
  const firebaseAuth = requireAuth();
  const result = await authSdk.createUserWithEmailAndPassword(firebaseAuth, email, password);
  await authSdk.updateProfile(result.user, { displayName });
  return result;
}

export function sendPasswordReset(email) {
  const firebaseAuth = requireAuth();
  return authSdk.sendPasswordResetEmail(firebaseAuth, email);
}

export function signOut() {
  const firebaseAuth = requireAuth();
  return authSdk.signOut(firebaseAuth);
}

export async function updateAccountProfile(user, displayName) {
  requireAuth();
  await authSdk.updateProfile(user, { displayName });
}

export function isGoogleSignInAvailable() {
  return isFirebaseConfigured && Boolean(auth);
}
