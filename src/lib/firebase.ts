
import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

const firebaseConfigValues = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

if (!firebaseConfigValues.apiKey) {
  console.error(
    'CRITICAL Firebase Init Error: NEXT_PUBLIC_FIREBASE_API_KEY is missing or undefined. Firebase cannot be initialized. Please check your environment variables.'
  );
}

// Initialize Firebase
let app: FirebaseApp;
try {
  if (!getApps().length) {
    app = initializeApp(firebaseConfigValues);
  } else {
    app = getApp();
  }
} catch (e) {
  console.error('Firebase: Critical error during initializeApp(config):', e);
  throw new Error(`Firebase initialization failed. Original error: ${e instanceof Error ? e.message : String(e)}. Check your Firebase project settings.`);
}

let auth: Auth;
let db: Firestore;

try {
  auth = getAuth(app);
  db = getFirestore(app);
} catch (e) {
  console.error('Firebase: Error getting Firebase services (auth, db). This often indicates an issue with the API key or project config:', e);
  throw new Error(`Failed to get Firebase services (auth/db). Original error: ${e instanceof Error ? e.message : String(e)}. This is often due to an invalid API key for the project.`);
}

export { app, auth, db };
