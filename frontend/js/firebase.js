import { firebaseConfig } from "./firebase-config.js";

const requiredConfig = ["apiKey", "authDomain", "projectId", "storageBucket", "appId"];
export const isFirebaseConfigured = requiredConfig.every((key) => Boolean(firebaseConfig[key]));
export const isNativePlatform = globalThis.Capacitor?.isNativePlatform?.() === true;

export let auth = null;
export let db = null;
export let storage = null;
export let authSdk = null;
export let firestoreSdk = null;
export let storageSdk = null;
export let firebaseInitializationError = null;

if (isFirebaseConfigured) {
  try {
    const [appSdk, loadedAuthSdk, loadedFirestoreSdk, loadedStorageSdk] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js"),
      import("https://www.gstatic.com/firebasejs/11.6.1/firebase-storage.js")
    ]);
    const app = appSdk.initializeApp(firebaseConfig);
    authSdk = loadedAuthSdk;
    firestoreSdk = loadedFirestoreSdk;
    storageSdk = loadedStorageSdk;
    auth = isNativePlatform
      ? authSdk.initializeAuth(app, {
        persistence: authSdk.indexedDBLocalPersistence
      })
      : authSdk.getAuth(app);
    db = firebaseConfig.firestoreDatabaseId
      ? firestoreSdk.getFirestore(app, firebaseConfig.firestoreDatabaseId)
      : firestoreSdk.getFirestore(app);
    storage = storageSdk.getStorage(app);
    if (!isNativePlatform) {
      await authSdk.setPersistence(auth, authSdk.browserLocalPersistence);
    }
    void (async function testConnection() {
      try {
        await firestoreSdk.getDocFromServer(firestoreSdk.doc(db, "test", "connection"));
      } catch (error) {
        if (error instanceof Error && error.message.includes("the client is offline")) {
          console.error("Please check your Firebase configuration.");
        }
      }
    })();
  } catch (error) {
    firebaseInitializationError = error;
    console.error("Firebase could not be initialized:", error);
  }
}
