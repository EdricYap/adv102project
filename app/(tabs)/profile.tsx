import { db } from '@/config/firebase';
import { useAuth } from '@/context/AuthContext';
import {
  markNotificationRead,
  Notification,
  subscribeToNotifications,
} from '@/services/bookingService';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { updateProfile } from 'firebase/auth';
import { collection, doc, getDocs, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// Compress an image URI/File to base64 — works on both native and web
async function compressToBase64(
  source: string | File,
  size: number,
  quality: number
): Promise<string> {
  // Web: use canvas
  if (typeof source !== 'string') {
    return new Promise((resolve, reject) => {
      const img = new (window as any).Image() as HTMLImageElement;
      const url = URL.createObjectURL(source);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas not supported'));
        const min = Math.min(img.width, img.height);
        const sx = (img.width - min) / 2;
        const sy = (img.height - min) / 2;
        ctx.drawImage(img, sx, sy, min, min, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = url;
    });
  }
  // Native: fetch URI and convert to base64 via FileReader
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.onload = () => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('FileReader failed'));
      reader.readAsDataURL(xhr.response);
    };
    xhr.onerror = () => reject(new Error('Failed to fetch image URI'));
    xhr.responseType = 'blob';
    xhr.open('GET', source, true);
    xhr.send(null);
  });
}

// Compress proof image (non-square, max 800px)
async function compressProofToBase64(
  source: string | File,
  quality: number
): Promise<string> {
  if (typeof source !== 'string') {
    return new Promise((resolve, reject) => {
      const img = new (window as any).Image() as HTMLImageElement;
      const url = URL.createObjectURL(source);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const MAX = 800;
        const ratio = Math.min(MAX / img.width, MAX / img.height, 1);
        const canvas = document.createElement('canvas');
        canvas.width = img.width * ratio;
        canvas.height = img.height * ratio;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas not supported'));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = url;
    });
  }
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.onload = () => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('FileReader failed'));
      reader.readAsDataURL(xhr.response);
    };
    xhr.onerror = () => reject(new Error('Failed to fetch image URI'));
    xhr.responseType = 'blob';
    xhr.open('GET', source, true);
    xhr.send(null);
  });
}

export default function ProfileScreen() {
  const { user, firebaseUser, logout, refreshUser } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [stats, setStats] = useState({ total: 0, completed: 0, pending: 0 });
  const [notifVisible, setNotifVisible] = useState(false);
  const [editVisible, setEditVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeToNotifications(user.uid, (notifs) => {
      setNotifications(notifs);
      setUnreadCount(notifs.filter((n) => !n.isRead).length);
    });
    loadStats();
    return unsub;
  }, [user]);

  const loadStats = async () => {
    if (!user) return;
    try {
      const q = query(collection(db, 'bookings'), where('clientId', '==', user.uid));
      const snap = await getDocs(q);
      const all = snap.docs.map((d) => d.data());
      setStats({
        total: all.length,
        completed: all.filter((b) => b.status === 'completed').length,
        pending: all.filter((b) => b.status === 'pending' || b.status === 'confirmed').length,
      });
    } catch (err) {
      console.log(err);
    }
  };

  const pickPhoto = async () => {
    if (!user) return;

    if (Platform.OS === 'web') {
      // Web: use file input
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = async (e: any) => {
        const file: File = e.target.files[0];
        if (!file) return;
        setUploading(true);
        try {
          console.log('Web: compressing file', file.name, file.size);
          const base64 = await compressToBase64(file, 200, 0.7);
          console.log('Web: base64 length', base64.length);
          await updateDoc(doc(db, 'users', user.uid), {
            photoURL: base64,
            updatedAt: serverTimestamp(),
          });
          console.log('Web: Firestore updated');
          setProfilePhoto(base64);
          await refreshUser();
          Alert.alert('Done', 'Profile photo updated!');
        } catch (error: any) {
          console.log('Web photo error:', error);
          Alert.alert('Error', error?.message || 'Could not update photo.');
        } finally {
          setUploading(false);
        }
      };
      input.click();
      return;
    }

    // Native: use ImagePicker with base64
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permission.status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow access to your photo library.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      setUploading(true);
      try {
        const asset = result.assets[0];
        console.log('base64 length:', asset.base64?.length ?? 0);
        if (!asset.base64 || asset.base64.length < 100) {
          throw new Error('Image data is empty. Please try a different photo.');
        }
        const base64 = `data:image/jpeg;base64,${asset.base64}`;
        await updateDoc(doc(db, 'users', user.uid), {
          photoURL: base64,
          updatedAt: serverTimestamp(),
        });
        setProfilePhoto(base64);
        await refreshUser();
        Alert.alert('Done', 'Profile photo updated!');
      } catch (error: any) {
        console.log('Photo upload failed:', error);
        Alert.alert('Error', error?.message || 'Could not update photo.');
      } finally {
        setUploading(false);
      }
    }
  };

  const handleSave = async () => {
    if (!editName.trim() || editName.trim().length < 2) {
      Alert.alert('Error', 'Name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', user!.uid), {
        fullName: editName.trim(),
        phone: editPhone.trim() || null,
        updatedAt: serverTimestamp(),
      });

      if (firebaseUser) {
        await updateProfile(firebaseUser, { displayName: editName.trim() });
      }

      await refreshUser();
      setEditVisible(false);
      Alert.alert('Saved!', 'Profile updated.');
    } catch (error) {
      console.log('Profile save failed:', error);
      Alert.alert('Error', 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      router.replace('/auth/login');
    } catch (error) {
      console.log('Logout failed:', error);
      Alert.alert('Error', 'Could not sign out. Please try again.');
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerView}>
          <Text style={styles.centerIcon}>👤</Text>
          <Text style={styles.centerTitle}>Sign in to view profile</Text>
          <TouchableOpacity style={styles.signInBtn} onPress={() => router.push('/auth/login')}>
            <Text style={styles.signInBtnText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const displayPhoto = profilePhoto || user.photoURL;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView style={styles.container}>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Profile</Text>
          <TouchableOpacity onPress={() => setNotifVisible(true)} style={styles.notifBtn}>
            <Text style={styles.notifIcon}>🔔</Text>
            {unreadCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Profile card */}
        <View style={styles.profileCard}>
          <TouchableOpacity style={styles.avatarWrap} onPress={pickPhoto} disabled={uploading}>
            {displayPhoto ? (
              <Image source={{ uri: displayPhoto }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarInitial}>
                  {user.displayName?.charAt(0)?.toUpperCase() || '?'}
                </Text>
              </View>
            )}
            <View style={styles.cameraIcon}>
              {uploading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={{ fontSize: 12 }}>📷</Text>
              )}
            </View>
          </TouchableOpacity>

          <Text style={styles.profileName}>{user.displayName || 'User'}</Text>
          <Text style={styles.profileEmail}>{user.email}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>{user.role.toUpperCase()}</Text>
          </View>

          <TouchableOpacity
            style={styles.editBtn}
            onPress={() => {
              setEditName(user.displayName || '');
              setEditPhone(user.phone || '');
              setEditVisible(true);
            }}
          >
            <Text style={styles.editBtnText}>Edit Profile</Text>
          </TouchableOpacity>
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statNum}>{stats.total}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statNum, { color: '#4caf50' }]}>{stats.completed}</Text>
            <Text style={styles.statLabel}>Done</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statNum, { color: '#ff9800' }]}>{stats.pending}</Text>
            <Text style={styles.statLabel}>Upcoming</Text>
          </View>
        </View>

        {/* Menu */}
        <View style={styles.menuSection}>
          {[
            { icon: '✂', label: 'Book Appointment', onPress: () => router.push('/(tabs)/book') },
            { icon: '📋', label: 'My Bookings', onPress: () => router.push('/(tabs)/bookings') },
            { icon: '🔔', label: `Notifications${unreadCount > 0 ? ` (${unreadCount})` : ''}`, onPress: () => setNotifVisible(true) },
          ].map((item) => (
            <TouchableOpacity key={item.label} style={styles.menuItem} onPress={item.onPress}>
              <Text style={styles.menuIcon}>{item.icon}</Text>
              <Text style={styles.menuLabel}>{item.label}</Text>
              <Text style={styles.menuArrow}>›</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>

        <View style={{ height: 30 }} />
      </ScrollView>

      {/* Notifications Modal */}
      <Modal visible={notifVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Notifications</Text>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                {unreadCount > 0 && (
                  <TouchableOpacity onPress={() => notifications.filter(n => !n.isRead).forEach(n => markNotificationRead(n.id))}>
                    <Text style={styles.markAllText}>Mark all read</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={() => setNotifVisible(false)}>
                  <Text style={styles.modalClose}>✕</Text>
                </TouchableOpacity>
              </View>
            </View>
            <ScrollView>
              {notifications.length === 0 ? (
                <Text style={styles.emptyText}>No notifications yet</Text>
              ) : (
                notifications.map((n) => (
                  <TouchableOpacity
                    key={n.id}
                    style={[styles.notifItem, !n.isRead && styles.notifItemUnread]}
                    onPress={() => markNotificationRead(n.id)}
                  >
                    <Text style={styles.notifItemIcon}>
                      {n.type === 'booking' ? '✂' : n.type === 'payment' ? '💰' : '🔔'}
                    </Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.notifTitle}>{n.title}</Text>
                      <Text style={styles.notifMsg}>{n.message}</Text>
                    </View>
                    {!n.isRead && <View style={styles.unreadDot} />}
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Edit Profile Modal */}
      <Modal visible={editVisible} animationType="fade" transparent>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={Keyboard.dismiss}>
          <View style={[styles.modalBox, { maxHeight: 380 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Profile</Text>
              <TouchableOpacity onPress={() => setEditVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.inputLabel}>Full Name</Text>
            <TextInput
              style={styles.modalInput}
              value={editName}
              onChangeText={setEditName}
              placeholder="Your full name"
              placeholderTextColor="#555"
              autoCapitalize="words"
            />
            <Text style={styles.inputLabel}>Phone Number</Text>
            <TextInput
              style={styles.modalInput}
              value={editPhone}
              onChangeText={setEditPhone}
              placeholder="09XX XXX XXXX"
              placeholderTextColor="#555"
              keyboardType="phone-pad"
            />
            <View style={styles.modalBtnRow}>
              <TouchableOpacity style={styles.modalBtnGhost} onPress={() => setEditVisible(false)}>
                <Text style={styles.modalBtnGhostText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, { flex: 1 }]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Save</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#0f0f0f' },
  container: { flex: 1, backgroundColor: '#0f0f0f' },
  centerView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    gap: 12,
  },
  centerIcon: { fontSize: 48 },
  centerTitle: { fontSize: 18, fontWeight: 'bold', color: '#fff' },
  signInBtn: {
    backgroundColor: '#e94560',
    borderRadius: 8,
    paddingHorizontal: 28,
    paddingVertical: 12,
    marginTop: 8,
  },
  signInBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1e1e1e',
  },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  notifBtn: { position: 'relative', padding: 4 },
  notifIcon: { fontSize: 22 },
  badge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: '#e94560',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: 'bold' },
  profileCard: {
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#1e1e1e',
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  avatarWrap: { position: 'relative', marginBottom: 12 },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 3,
    borderColor: '#e94560',
  },
  avatarPlaceholder: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#e94560',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#e94560',
  },
  avatarInitial: { fontSize: 34, fontWeight: 'bold', color: '#fff' },
  cameraIcon: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#333',
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#555',
  },
  profileName: { fontSize: 20, fontWeight: 'bold', color: '#fff', marginBottom: 4 },
  profileEmail: { fontSize: 13, color: '#888', marginBottom: 8 },
  roleBadge: {
    backgroundColor: '#2a2a2a',
    borderRadius: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginBottom: 12,
  },
  roleText: { fontSize: 11, color: '#aaa', letterSpacing: 1 },
  editBtn: {
    borderWidth: 1,
    borderColor: '#e94560',
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  editBtnText: { color: '#e94560', fontSize: 14, fontWeight: '600' },
  statsRow: {
    flexDirection: 'row',
    padding: 16,
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#1e1e1e',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  statNum: { fontSize: 24, fontWeight: 'bold', color: '#fff', marginBottom: 4 },
  statLabel: { fontSize: 11, color: '#666', textTransform: 'uppercase', letterSpacing: 1 },
  menuSection: { paddingHorizontal: 16, gap: 8 },
  menuItem: {
    backgroundColor: '#1e1e1e',
    borderRadius: 10,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2a2a2a',
    gap: 12,
  },
  menuIcon: { fontSize: 20 },
  menuLabel: { flex: 1, fontSize: 15, color: '#fff' },
  menuArrow: { fontSize: 20, color: '#555' },
  logoutBtn: {
    backgroundColor: '#1e1e1e',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#f44336',
  },
  logoutText: { color: '#f44336', fontWeight: 'bold', fontSize: 15 },
  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },
  modalBox: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 20,
    maxHeight: '80%',
    borderTopWidth: 2,
    borderTopColor: '#e94560',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#fff' },
  modalClose: { fontSize: 18, color: '#666', padding: 4 },
  markAllText: { fontSize: 12, color: '#e94560' },
  emptyText: { textAlign: 'center', color: '#555', padding: 24, fontStyle: 'italic' },
  notifItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
    gap: 10,
  },
  notifItemUnread: { backgroundColor: '#1e1a1a' },
  notifItemIcon: { fontSize: 18, marginTop: 2 },
  notifTitle: { fontSize: 14, fontWeight: '600', color: '#fff', marginBottom: 2 },
  notifMsg: { fontSize: 12, color: '#888', lineHeight: 17 },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#e94560',
    marginTop: 6,
  },
  inputLabel: { fontSize: 13, color: '#aaa', marginBottom: 6 },
  modalInput: {
    backgroundColor: '#2a2a2a',
    borderRadius: 8,
    padding: 12,
    color: '#fff',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#333',
    marginBottom: 14,
  },
  modalBtnRow: { flexDirection: 'row', gap: 10 },
  modalBtnGhost: {
    backgroundColor: '#2a2a2a',
    borderRadius: 8,
    padding: 13,
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalBtnGhostText: { color: '#aaa', fontWeight: '600' },
  saveBtn: {
    backgroundColor: '#e94560',
    borderRadius: 8,
    padding: 13,
    alignItems: 'center',
  },
  saveBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
});
