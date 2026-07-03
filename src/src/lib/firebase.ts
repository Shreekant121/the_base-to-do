import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Replace these placeholders with your actual keys from the Firebase Console later
const firebaseConfig = {
  apiKey: "AIzaSyAW74MjitTEUDp-h08CfGEpRLo_yWIz0ow",
  authDomain: "mutineer-os.firebaseapp.com",
  projectId: "mutineer-os",
  storageBucket: "mutineer-os.firebasestorage.app",
  messagingSenderId: "248415059710",
  appId: "1:248415059710:web:f983dcdbb64deaf76defaf"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
// Request explicit read/write access permissions for Google Tasks API during login
googleProvider.addScope('https://www.googleapis.com/auth/tasks');
// Request offline access to capture the continuous background refresh token
googleProvider.setCustomParameters({
  access_type: 'offline',
  prompt: 'consent'
});

export const db = getFirestore(app);
export const signInWithGoogle = async () => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const token = credential?.accessToken;
    return { user: result.user, token };
  } catch (error) {
    console.error("Authentication Engine Error:", error);
    throw error;
  }
};