import { nativeAuthPersistenceEnabled } from '@/config/firebase';
import { useAuth } from '@/context/AuthContext';
import { Redirect } from 'expo-router';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

export default function Index() {
  const { user, loading } = useAuth();

  // Debug logs to help diagnose persistence issues
  // Remove these after debugging
  // eslint-disable-next-line no-console
  console.log('Index screen - nativeAuthPersistenceEnabled =', nativeAuthPersistenceEnabled, 'loading =', loading, 'user =', user?.uid);

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.logoCircle}>
          <Text style={styles.logoIcon}>✂</Text>
        </View>
        <Text style={styles.appName}>SmootheFade Away</Text>
        <ActivityIndicator color="#e94560" size="large" style={{ marginTop: 24 }} />
      </View>
    );
  }

  if (user) {
    return <Redirect href="/(tabs)" />;
  }

  return <Redirect href="/auth/login" />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f0f',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  logoCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#e94560',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  logoIcon: { fontSize: 36, color: '#fff' },
  appName: { fontSize: 22, fontWeight: 'bold', color: '#fff' },
});
