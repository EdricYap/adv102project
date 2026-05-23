/**
 * Firebase Configuration – SmootheFade Away Barbershop
 * Replace the firebaseConfig values with your actual Firebase project credentials.
 *
 * To set up:
 * 1. Go to https://console.firebase.google.com
 * 2. Create a project named "smoothefade-away"
 * 3. Add a Web app and copy the config values below
 * 4. Enable Authentication (Email/Password)
 * 5. Enable Firestore Database
 * 6. Enable Storage
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { Platform } from 'react-native';

const firebaseConfig = {
  apiKey: "AIzaSyAuiNPIcn8Ev01TRUuo8BkBQfBJ19rs8cw",
  authDomain: "advproject-f0cd3.firebaseapp.com",
  projectId: "advproject-f0cd3",
  storageBucket: "advproject-f0cd3.firebasestorage.app",
  messagingSenderId: "603755758708",
  appId: "1:603755758708:web:0f95f80fceb1b96376bd21",
};

// Initialize Firebase (avoid duplicate initialization)
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Guarded/native-friendly initialization: avoid static import of
// 'firebase/auth/react-native' which can cause Metro bundler resolution errors.
let _auth: any;
let _nativeAuthEnabled = false;
if (Platform.OS !== 'web') {
  try {
    const { initializeAuth, getReactNativePersistence } = require('firebase/auth/react-native');
    _auth = initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
    _nativeAuthEnabled = true;
  } catch (e) {
    // Fallback to default web auth if native module cannot be resolved
    // (this keeps the app running while you update packages or configs)
    // eslint-disable-next-line no-console
    console.warn('Native firebase auth persistence not available, falling back to getAuth:', e);
    _auth = getAuth(app);
  }
} else {
  _auth = getAuth(app);
}

export const auth = _auth;
export const nativeAuthPersistenceEnabled = _nativeAuthEnabled;

// Firestore database
export const db = getFirestore(app);

// Firebase Storage
export const storage = getStorage(app);

export default app;
