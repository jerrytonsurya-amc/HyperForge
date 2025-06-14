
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

// Log the config being used. This is safe as NEXT_PUBLIC_ variables are meant to be public.
// This will help verify if the env vars are loaded correctly on the client/server.
console.log('Firebase: Attempting to initialize with config:', firebaseConfigValues);

if (!firebaseConfigValues.apiKey) {
  console.error(
    'CRITICAL Firebase Init Error: NEXT_PUBLIC_FIREBASE_API_KEY is missing or undefined. Firebase cannot be initialized. Please check your environment variables.'
  );
  // For a client-side runtime error, throwing here might be too disruptive
  // depending on how the app handles it. The log should be a strong indicator.
  // If this app were server-side only, throwing new Error(...) would be appropriate.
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
  console.error('Firebase: Config used during failed initializeApp:', firebaseConfigValues);
  throw new Error(`Firebase initialization failed. Original error: ${e instanceof Error ? e.message : String(e)}. Check the logged config above.`);
}

let auth: Auth;
let db: Firestore;

try {
  auth = getAuth(app);
  db = getFirestore(app);
} catch (e) {
  // This is where auth/invalid-api-key typically surfaces if initializeApp "succeeded" but the key is bad for auth.
  console.error('Firebase: Error getting Firebase services (auth, db). This often indicates an issue with the API key or project config:', e);
  console.error('Firebase: Config used when this error occurred:', firebaseConfigValues);
  throw new Error(`Failed to get Firebase services (auth/db). Original error: ${e instanceof Error ? e.message : String(e)}. This is often due to an invalid API key for the project. Check the logged config and your Firebase project settings.`);
}

export { app, auth, db };
