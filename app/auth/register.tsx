import { db } from '@/config/firebase';
import { useAuth } from '@/context/AuthContext';
import { router } from 'expo-router';
import { getAuth } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import React, { useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Keyboard,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

// Secret code to register as admin
const ADMIN_SECRET = 'SMOOTHEFADE2024';

export default function RegisterScreen() {
  const { register } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [adminCode, setAdminCode] = useState('');
  const [showAdminField, setShowAdminField] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!fullName.trim() || fullName.trim().length < 2) {
      Alert.alert('Error', 'Please enter your full name');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      Alert.alert('Error', 'Please enter a valid email');
      return;
    }
    if (!phone.trim()) {
      Alert.alert('Error', 'Please enter your phone number');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }

    const isAdmin = adminCode.trim().toUpperCase() === ADMIN_SECRET;

    setLoading(true);
    try {
      // Register the user (creates as 'client' by default)
      await register(email.trim().toLowerCase(), password, fullName.trim(), phone.trim());

      // If admin code is correct, upgrade role to admin
      if (isAdmin) {
        const auth = getAuth();
        const currentUser = auth.currentUser;
        if (currentUser) {
          await setDoc(doc(db, 'users', currentUser.uid), {
            uid: currentUser.uid,
            email: email.trim().toLowerCase(),
            fullName: fullName.trim(),
            phone: phone.trim(),
            role: 'admin',
            photoURL: null,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          Alert.alert('Admin Account Created!', `Welcome, ${fullName}! You have admin access.`, [
            { text: 'OK', onPress: () => router.replace('/(tabs)') },
          ]);
          return;
        }
      }

      router.replace('/(tabs)');
    } catch (err: any) {
      let msg = 'Registration failed. Please try again.';
      if (err.code === 'auth/email-already-in-use') {
        msg = 'This email is already registered.';
      }
      Alert.alert('Error', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={Keyboard.dismiss}
      >

        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Create Account</Text>
        <Text style={styles.subtitle}>Join SmootheFade Away</Text>

        <View style={styles.formBox}>

          <Text style={styles.label}>Full Name</Text>
          <TextInput
            style={styles.input}
            value={fullName}
            onChangeText={setFullName}
            placeholder="e.g. Juan dela Cruz"
            placeholderTextColor="#666"
            autoCapitalize="words"
          />

          <Text style={styles.label}>Email Address</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="your@email.com"
            placeholderTextColor="#666"
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <Text style={styles.label}>Phone Number</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            placeholder="09XX XXX XXXX"
            placeholderTextColor="#666"
            keyboardType="phone-pad"
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="At least 6 characters"
            placeholderTextColor="#666"
            secureTextEntry
          />

          <Text style={styles.label}>Confirm Password</Text>
          <TextInput
            style={styles.input}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Re-enter your password"
            placeholderTextColor="#666"
            secureTextEntry
          />

          {/* Admin code toggle */}
          <TouchableOpacity
            style={styles.adminToggle}
            onPress={() => setShowAdminField(!showAdminField)}
          >
            <Text style={styles.adminToggleText}>
              {showAdminField ? '▼ Hide admin code' : '▶ Have an admin code?'}
            </Text>
          </TouchableOpacity>

          {showAdminField && (
            <>
              <Text style={styles.label}>Admin Code</Text>
              <TextInput
                style={[styles.input, styles.adminInput]}
                value={adminCode}
                onChangeText={setAdminCode}
                placeholder="Enter admin code"
                placeholderTextColor="#555"
                autoCapitalize="characters"
                secureTextEntry
              />
              <Text style={styles.adminHint}>
                Enter the admin code to register as an administrator.
              </Text>
            </>
          )}

          <TouchableOpacity
            style={[styles.registerBtn, loading && { opacity: 0.6 }]}
            onPress={handleRegister}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.registerBtnText}>Create Account</Text>
            )}
          </TouchableOpacity>

          <View style={styles.loginRow}>
            <Text style={styles.loginText}>Already have an account? </Text>
            <TouchableOpacity onPress={() => router.push('/auth/login')}>
              <Text style={styles.loginLink}>Sign in</Text>
            </TouchableOpacity>
          </View>

        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f0f',
  },
  scroll: {
    flexGrow: 1,
    padding: 20,
    paddingTop: 50,
  },
  backBtn: {
    marginBottom: 16,
  },
  backText: {
    color: '#e94560',
    fontSize: 15,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#888',
    marginBottom: 24,
  },
  formBox: {
    backgroundColor: '#1e1e1e',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  label: {
    fontSize: 13,
    color: '#aaa',
    marginBottom: 6,
    marginTop: 4,
  },
  input: {
    backgroundColor: '#2a2a2a',
    borderRadius: 8,
    padding: 12,
    color: '#fff',
    fontSize: 15,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#333',
  },
  adminToggle: {
    marginBottom: 12,
    marginTop: 4,
  },
  adminToggleText: {
    color: '#555',
    fontSize: 13,
  },
  adminInput: {
    borderColor: '#e94560',
  },
  adminHint: {
    fontSize: 11,
    color: '#555',
    marginTop: -10,
    marginBottom: 14,
    fontStyle: 'italic',
  },
  registerBtn: {
    backgroundColor: '#e94560',
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  registerBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 16,
  },
  loginText: {
    color: '#888',
    fontSize: 13,
  },
  loginLink: {
    color: '#e94560',
    fontSize: 13,
    fontWeight: '600',
  },
});
