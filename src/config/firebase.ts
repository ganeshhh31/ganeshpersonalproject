import { initializeApp, getApps, FirebaseApp } from "firebase/app";
import { getAuth, Auth } from "firebase/auth";
import { getFirestore, Firestore, enableIndexedDbPersistence } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let initializationError: Error | null = null;
let persistenceEnabled = false;

function isConfigValid(): boolean {
  return !!(
    firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.storageBucket &&
    firebaseConfig.messagingSenderId &&
    firebaseConfig.appId &&
    firebaseConfig.apiKey !== "your-api-key-here"
  );
}

function enablePersistenceIfNeeded(firestoreInstance: Firestore): void {
  // Only enable on web (where window exists and IndexedDB is available)
  // In React Native, persistence is enabled by default and cannot be configured via JS SDK
  if (typeof window !== "undefined" && !persistenceEnabled) {
    enableIndexedDbPersistence(firestoreInstance)
      .then(() => {
        persistenceEnabled = true;
      })
      .catch((err) => {
        if (err.code === "failed-precondition") {
          console.warn("Firestore persistence failed: multiple tabs open");
        } else if (err.code === "unimplemented") {
          console.warn("Firestore persistence not available in this environment");
        } else {
          console.warn("Firestore persistence error:", err.message);
        }
      });
  } else if (typeof window === "undefined") {
    // React Native: persistence is enabled by default in native SDKs
    // For JS SDK on RN, we can't enable it, but we mark as handled
    persistenceEnabled = true;
  }
}

function initializeFirebaseInternal(): { app: FirebaseApp; auth: Auth; db: Firestore } {
  if (initializationError) {
    throw initializationError;
  }

  if (!isConfigValid()) {
    const error = new Error(
      "Firebase configuration is missing or incomplete. Please set EXPO_PUBLIC_FIREBASE_* environment variables in .env file."
    );
    initializationError = error;
    throw error;
  }

  if (getApps().length === 0) {
    app = initializeApp(firebaseConfig);
  } else {
    app = getApps()[0];
  }

  auth = getAuth(app);
  db = getFirestore(app);

  // Enable persistence BEFORE any Firestore operations
  enablePersistenceIfNeeded(db);

  return { app, auth, db };
}

export function initializeFirebase(): { app: FirebaseApp; auth: Auth; db: Firestore } {
  // Return existing instances if already initialized
  if (app && auth && db) {
    return { app, auth, db };
  }

  return initializeFirebaseInternal();
}

export function getFirebaseAuth(): Auth | null {
  if (!auth) {
    try {
      initializeFirebase();
    } catch (error) {
      console.warn("Firebase auth unavailable:", (error as Error).message);
      return null;
    }
  }
  return auth;
}

export function getFirestoreDb(): Firestore | null {
  if (!db) {
    try {
      initializeFirebase();
    } catch (error) {
      console.warn("Firestore unavailable:", (error as Error).message);
      return null;
    }
  }
  return db;
}

export function isFirebaseConfigured(): boolean {
  return isConfigValid();
}

export function getInitializationError(): Error | null {
  return initializationError;
}