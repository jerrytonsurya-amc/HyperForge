
import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyBipt8_3ImSdHjJ4nmZ5cC4jX8m5ia-5iA",
  authDomain: "hyperforge-33635203-a50e3.firebaseapp.com",
  projectId: "hyperforge-33635203-a50e3",
  storageBucket: "hyperforge-33635203-a50e3.firebasestorage.app",
  messagingSenderId: "119702969946",
  appId: "1:119702969946:web:afd48e9a4832d3d3100263"
};


// Initialize Firebase
let app: FirebaseApp;
try {
  if (!getApps().length) {
    app = initializeApp(firebaseConfig);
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
