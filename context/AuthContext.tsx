import { auth, db, nativeAuthPersistenceEnabled } from '@/config/firebase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
    createUserWithEmailAndPassword,
    onAuthStateChanged,
    signInWithEmailAndPassword,
    signOut,
    updateProfile,
    User,
} from 'firebase/auth';
import {
    addDoc,
    collection,
    doc,
    getDoc,
    serverTimestamp,
    setDoc,
} from 'firebase/firestore';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  phone: string | null;
  role: 'client' | 'barber' | 'admin';
}

interface AuthContextType {
  user: AuthUser | null;
  firebaseUser: User | null;
  loading: boolean;
  register: (email: string, password: string, fullName: string, phone: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchUserProfile = async (fbUser: User): Promise<AuthUser> => {
    try {
      const snap = await getDoc(doc(db, 'users', fbUser.uid));
      const data = snap.data();
      return {
        uid: fbUser.uid,
        email: fbUser.email,
        displayName: data?.fullName || fbUser.displayName || null,
        photoURL: data?.photoURL || fbUser.photoURL || null,
        phone: data?.phone || null,
        role: data?.role || 'client',
      };
    } catch {
      return {
        uid: fbUser.uid,
        email: fbUser.email,
        displayName: fbUser.displayName,
        photoURL: fbUser.photoURL,
        phone: null,
        role: 'client',
      };
    }
  };

  const EMAIL_STORE_KEY = 'smoothefade-email';
  const PASSWORD_STORE_KEY = 'smoothefade-password';

  const saveCredentials = async (email: string, password: string) => {
    await AsyncStorage.setItem(EMAIL_STORE_KEY, email);
    await AsyncStorage.setItem(PASSWORD_STORE_KEY, password);
  };

  const clearCredentials = async () => {
    await AsyncStorage.removeItem(EMAIL_STORE_KEY);
    await AsyncStorage.removeItem(PASSWORD_STORE_KEY);
  };

  const restoreCredentials = async () => {
    const email = await AsyncStorage.getItem(EMAIL_STORE_KEY);
    const password = await AsyncStorage.getItem(PASSWORD_STORE_KEY);
    if (email && password) {
      return { email, password };
    }
    return null;
  };

  const hasTriedRestoreRef = useRef(false);

  useEffect(() => {
    // Debug: log whether native persistence was enabled and auth events
    // eslint-disable-next-line no-console
    console.log('AuthContext - nativeAuthPersistenceEnabled =', nativeAuthPersistenceEnabled);

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      // eslint-disable-next-line no-console
      console.log('AuthContext onAuthStateChanged - fbUser =', fbUser ? fbUser.uid : null);

      if (fbUser) {
        setFirebaseUser(fbUser);
        const profile = await fetchUserProfile(fbUser);
        setUser(profile);
        setLoading(false);
        return;
      }

      if (!hasTriedRestoreRef.current) {
        hasTriedRestoreRef.current = true;
        const credentials = await restoreCredentials();
        if (credentials) {
          try {
            await signInWithEmailAndPassword(auth, credentials.email, credentials.password);
            return;
          } catch (error) {
            // eslint-disable-next-line no-console
            console.warn('Auto sign-in failed, clearing stored credentials', error);
            await clearCredentials();
          }
        }
      }

      setFirebaseUser(null);
      setUser(null);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const register = async (email: string, password: string, fullName: string, phone: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: fullName });
    await setDoc(doc(db, 'users', cred.user.uid), {
      uid: cred.user.uid,
      email,
      fullName,
      phone,
      role: 'client',
      photoURL: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await addDoc(collection(db, 'activityLogs'), {
      userId: cred.user.uid,
      action: 'REGISTER',
      description: 'New user registered',
      timestamp: serverTimestamp(),
    });
    await saveCredentials(email, password);
  };

  const login = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
    await saveCredentials(email, password);
  };

  const logout = async () => {
    try {
      // Clear local state immediately and sign out the current user.
      setUser(null);
      setFirebaseUser(null);
      await clearCredentials();
      await signOut(auth);
    } catch (error) {
      console.log('Auth signOut failed:', error);
      throw error;
    }
  };

  const refreshUser = async () => {
    if (firebaseUser) {
      const profile = await fetchUserProfile(firebaseUser);
      setUser(profile);
    }
  };

  return (
    <AuthContext.Provider value={{ user, firebaseUser, loading, register, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
