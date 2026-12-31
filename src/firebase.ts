import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage, type FirebaseStorage } from "firebase/storage";

const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;

export const isFirebaseConfigured = Boolean(apiKey && projectId);

const firebaseConfig = isFirebaseConfigured
  ? {
      apiKey,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
    }
  : {
      apiKey: "demo-unconfigured-key",
      authDomain: "demo-unconfigured.firebaseapp.com",
      projectId: "demo-unconfigured",
      storageBucket: "demo-unconfigured.appspot.com",
      messagingSenderId: "000000000000",
      appId: "1:000000000000:web:000000000000",
    };

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app);

let authInstance: Auth | null = null;
if (isFirebaseConfigured) {
  try {
    authInstance = getAuth(app);
  } catch {
    authInstance = null;
  }
}
export const auth = authInstance;

let storageInstance: FirebaseStorage | null = null;
if (isFirebaseConfigured) {
  try {
    storageInstance = getStorage(app);
  } catch {
    storageInstance = null;
  }
}
export const storage = storageInstance;