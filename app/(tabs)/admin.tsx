import { db } from '@/config/firebase';
import { useAuth } from '@/context/AuthContext';
import { router } from 'expo-router';
import {
    addDoc,
    collection,
    doc,
    onSnapshot,
    query,
    serverTimestamp,
    updateDoc,
} from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type BookingStatus = 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';

interface Booking {
  id: string;
  clientId: string;
  clientName: string;
  barberId: string;
  barberName: string;
  serviceName: string;
  servicePrice: number;
  appointmentDate: string;
  appointmentTime: string;
  status: BookingStatus;
  paymentStatus: string;
  notes?: string;
  cancellationReason?: string;
  createdAt?: any;
}

const STATUS_COLOR: Record<string, string> = {
  pending: '#ff9800',
  confirmed: '#2196f3',
  in_progress: '#9c27b0',
  completed: '#4caf50',
  cancelled: '#f44336',
};

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export default function AdminScreen() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('all');
  const [selected, setSelected] = useState<Booking | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [activeTab, setActiveTab] = useState<'bookings' | 'stats'>('bookings');

  useEffect(() => {
    if (!user || user.role !== 'admin') return;
    const unsub = onSnapshot(query(collection(db, 'bookings')), (snap) => {
      const data = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as Booking))
        .sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
      setBookings(data);
      setLoading(false);
    });
    return unsub;
  }, [user]);

  if (!user) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.center}>
          <Text style={s.centerIcon}>🔒</Text>
          <Text style={s.centerTitle}>Sign in required</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (user.role !== 'admin') {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.center}>
          <Text style={s.centerIcon}>🚫</Text>
          <Text style={s.centerTitle}>Admin Access Only</Text>
          <Text style={s.centerSub}>You do not have admin privileges.</Text>
          <TouchableOpacity style={s.goBackBtn} onPress={() => router.replace('/(tabs)')}>
            <Text style={s.goBackText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // Stats
  const total = bookings.length;
  const pending = bookings.filter((b) => b.status === 'pending').length;
  const confirmed = bookings.filter((b) => b.status === 'confirmed').length;
  const inProgress = bookings.filter((b) => b.status === 'in_progress').length;
  const completed = bookings.filter((b) => b.status === 'completed').length;
  const cancelled = bookings.filter((b) => b.status === 'cancelled').length;
  const revenue = bookings
    .filter((b) => b.paymentStatus === 'paid')
    .reduce((sum, b) => sum + (b.servicePrice || 0), 0);

  const filtered = filterStatus === 'all' ? bookings : bookings.filter((b) => b.status === filterStatus);

  // Update booking status
  const updateStatus = async (bookingId: string, status: BookingStatus, reason?: string) => {
    setUpdating(true);
    try {
      const updates: Record<string, any> = {
        status,
        updatedAt: serverTimestamp(),
      };
      if (status === 'completed') updates.completedAt = serverTimestamp();
      if (status === 'cancelled') {
        updates.cancelledAt = serverTimestamp();
        updates.cancellationReason = reason || 'Cancelled by admin';
      }
      await updateDoc(doc(db, 'bookings', bookingId), updates);

      // Notify client
      const booking = bookings.find((b) => b.id === bookingId);
      if (booking) {
        const messages: Record<string, string> = {
          confirmed: `Your booking for ${booking.serviceName} on ${booking.appointmentDate} at ${booking.appointmentTime} has been confirmed!`,
          in_progress: `Your appointment for ${booking.serviceName} is now in progress.`,
          completed: `Your appointment for ${booking.serviceName} is complete. Thank you!`,
          cancelled: `Your booking for ${booking.serviceName} has been cancelled. Reason: ${reason || 'Cancelled by admin'}`,
        };
        if (messages[status]) {
          await addDoc(collection(db, 'notifications'), {
            userId: booking.clientId,
            title: `Booking ${STATUS_LABEL[status]}`,
            message: messages[status],
            type: 'booking',
            isRead: false,
            relatedId: bookingId,
            createdAt: serverTimestamp(),
          });
        }
        await addDoc(collection(db, 'activityLogs'), {
          userId: user.uid,
          action: `ADMIN_BOOKING_${status.toUpperCase()}`,
          description: `Admin updated booking ${bookingId} to ${status}`,
          relatedId: bookingId,
          timestamp: serverTimestamp(),
        });
      }

      setModalVisible(false);
      setCancelModalVisible(false);
      setCancelReason('');
      Alert.alert('Updated!', `Booking status set to ${STATUS_LABEL[status]}`);
    } catch {
      Alert.alert('Error', 'Could not update booking.');
    } finally {
      setUpdating(false);
    }
  };

  const openDetail = (booking: Booking) => {
    setSelected(booking);
    setModalVisible(true);
  };

  const renderBooking = ({ item }: { item: Booking }) => (
    <TouchableOpacity style={s.card} onPress={() => openDetail(item)}>
      <View style={s.cardTop}>
        <Text style={s.cardService}>{item.serviceName}</Text>
        <View style={[s.badge, { backgroundColor: STATUS_COLOR[item.status] + '25' }]}>
          <Text style={[s.badgeText, { color: STATUS_COLOR[item.status] }]}>
            {STATUS_LABEL[item.status]}
          </Text>
        </View>
      </View>
      <Text style={s.cardClient}>👤 {item.clientName}</Text>
      <Text style={s.cardBarber}>✂ {item.barberName}</Text>
      <View style={s.cardMeta}>
        <Text style={s.metaText}>📅 {item.appointmentDate}</Text>
        <Text style={s.metaText}>🕐 {item.appointmentTime}</Text>
        <Text style={s.metaText}>₱{item.servicePrice}</Text>
        <Text style={[s.metaText, { color: item.paymentStatus === 'paid' ? '#4caf50' : '#ff9800' }]}>
          {item.paymentStatus === 'paid' ? '✅ Paid' : '⏳ Unpaid'}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={s.safe}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.headerTitle}>⚙️ Admin Panel</Text>
        <Text style={s.headerSub}>SmootheFade Away</Text>
      </View>

      {/* Tab switcher */}
      <View style={s.tabRow}>
        <TouchableOpacity
          style={[s.tabBtn, activeTab === 'bookings' && s.tabBtnActive]}
          onPress={() => setActiveTab('bookings')}
        >
          <Text style={[s.tabBtnText, activeTab === 'bookings' && s.tabBtnTextActive]}>
            📋 Bookings
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.tabBtn, activeTab === 'stats' && s.tabBtnActive]}
          onPress={() => setActiveTab('stats')}
        >
          <Text style={[s.tabBtnText, activeTab === 'stats' && s.tabBtnTextActive]}>
            📊 Stats
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={s.center}>
          <ActivityIndicator color="#e94560" size="large" />
          <Text style={s.centerSub}>Loading bookings...</Text>
        </View>
      ) : activeTab === 'stats' ? (
        // ── Stats Tab ──
        <ScrollView style={{ padding: 16 }}>
          <Text style={s.sectionTitle}>Overview</Text>
          <View style={s.statsGrid}>
            {[
              { label: 'Total Bookings', value: total, color: '#fff' },
              { label: 'Pending', value: pending, color: '#ff9800' },
              { label: 'Confirmed', value: confirmed, color: '#2196f3' },
              { label: 'In Progress', value: inProgress, color: '#9c27b0' },
              { label: 'Completed', value: completed, color: '#4caf50' },
              { label: 'Cancelled', value: cancelled, color: '#f44336' },
            ].map((item) => (
              <View key={item.label} style={s.statCard}>
                <Text style={[s.statNum, { color: item.color }]}>{item.value}</Text>
                <Text style={s.statLabel}>{item.label}</Text>
              </View>
            ))}
          </View>

          <View style={s.revenueCard}>
            <Text style={s.revenueLabel}>Total Revenue (Paid)</Text>
            <Text style={s.revenueValue}>₱{revenue.toLocaleString()}</Text>
          </View>

          <Text style={s.sectionTitle}>Recent Bookings</Text>
          {bookings.slice(0, 5).map((b) => (
            <View key={b.id} style={s.recentRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.recentName}>{b.clientName}</Text>
                <Text style={s.recentSub}>{b.serviceName} · {b.appointmentDate}</Text>
              </View>
              <View style={[s.badge, { backgroundColor: STATUS_COLOR[b.status] + '25' }]}>
                <Text style={[s.badgeText, { color: STATUS_COLOR[b.status] }]}>
                  {STATUS_LABEL[b.status]}
                </Text>
              </View>
            </View>
          ))}
        </ScrollView>
      ) : (
        // ── Bookings Tab ──
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.filterRow}>
            {['all', 'pending', 'confirmed', 'in_progress', 'completed', 'cancelled'].map((st) => (
              <TouchableOpacity
                key={st}
                style={[s.filterChip, filterStatus === st && s.filterChipActive]}
                onPress={() => setFilterStatus(st)}
              >
                <Text style={[s.filterChipText, filterStatus === st && s.filterChipTextActive]}>
                  {st === 'all' ? 'All' : STATUS_LABEL[st]}
                  {st !== 'all' && ` (${bookings.filter((b) => b.status === st).length})`}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {filtered.length === 0 ? (
            <View style={s.center}>
              <Text style={s.centerIcon}>📋</Text>
              <Text style={s.centerTitle}>No bookings</Text>
            </View>
          ) : (
            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id}
              renderItem={renderBooking}
              contentContainerStyle={{ padding: 16 }}
            />
          )}
        </>
      )}

      {/* ── Booking Detail Modal ── */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={s.overlay}>
          <View style={s.modalBox}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Manage Booking</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Text style={s.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            {selected && (
              <ScrollView showsVerticalScrollIndicator={false}>
                {/* Info rows */}
                {[
                  ['Client', selected.clientName],
                  ['Service', selected.serviceName],
                  ['Barber', selected.barberName],
                  ['Date', selected.appointmentDate],
                  ['Time', selected.appointmentTime],
                  ['Price', `₱${selected.servicePrice}`],
                  ['Payment', selected.paymentStatus.toUpperCase()],
                ].map(([label, value]) => (
                  <View key={label} style={s.detailRow}>
                    <Text style={s.detailLabel}>{label}</Text>
                    <Text style={s.detailValue}>{value}</Text>
                  </View>
                ))}

                {/* Current status */}
                <View style={s.detailRow}>
                  <Text style={s.detailLabel}>Status</Text>
                  <View style={[s.badge, { backgroundColor: STATUS_COLOR[selected.status] + '25' }]}>
                    <Text style={[s.badgeText, { color: STATUS_COLOR[selected.status] }]}>
                      {STATUS_LABEL[selected.status]}
                    </Text>
                  </View>
                </View>

                {selected.notes ? (
                  <View style={s.detailRow}>
                    <Text style={s.detailLabel}>Notes</Text>
                    <Text style={[s.detailValue, { maxWidth: '65%', textAlign: 'right' }]}>{selected.notes}</Text>
                  </View>
                ) : null}

                {selected.cancellationReason ? (
                  <View style={s.detailRow}>
                    <Text style={s.detailLabel}>Cancel Reason</Text>
                    <Text style={[s.detailValue, { color: '#f44336', maxWidth: '65%', textAlign: 'right' }]}>
                      {selected.cancellationReason}
                    </Text>
                  </View>
                ) : null}

                {/* Action buttons */}
                <Text style={s.actionTitle}>Admin Actions</Text>

                {selected.status === 'pending' && (
                  <TouchableOpacity
                    style={[s.actionBtn, { backgroundColor: '#1a2a3a', borderColor: '#2196f3' }]}
                    onPress={() => updateStatus(selected.id, 'confirmed')}
                    disabled={updating}
                  >
                    {updating ? <ActivityIndicator color="#2196f3" /> : (
                      <Text style={[s.actionBtnText, { color: '#2196f3' }]}>✅ Confirm Booking</Text>
                    )}
                  </TouchableOpacity>
                )}

                {selected.status === 'confirmed' && (
                  <TouchableOpacity
                    style={[s.actionBtn, { backgroundColor: '#1a1a2a', borderColor: '#9c27b0' }]}
                    onPress={() => updateStatus(selected.id, 'in_progress')}
                    disabled={updating}
                  >
                    {updating ? <ActivityIndicator color="#9c27b0" /> : (
                      <Text style={[s.actionBtnText, { color: '#9c27b0' }]}>▶ Mark In Progress</Text>
                    )}
                  </TouchableOpacity>
                )}

                {(selected.status === 'confirmed' || selected.status === 'in_progress') && (
                  <TouchableOpacity
                    style={[s.actionBtn, { backgroundColor: '#0a2a0a', borderColor: '#4caf50' }]}
                    onPress={() => updateStatus(selected.id, 'completed')}
                    disabled={updating}
                  >
                    {updating ? <ActivityIndicator color="#4caf50" /> : (
                      <Text style={[s.actionBtnText, { color: '#4caf50' }]}>🏁 Mark Completed</Text>
                    )}
                  </TouchableOpacity>
                )}

                {selected.status !== 'cancelled' && selected.status !== 'completed' && (
                  <TouchableOpacity
                    style={[s.actionBtn, { backgroundColor: '#2a0a0a', borderColor: '#f44336' }]}
                    onPress={() => {
                      setModalVisible(false);
                      setCancelModalVisible(true);
                    }}
                    disabled={updating}
                  >
                    <Text style={[s.actionBtnText, { color: '#f44336' }]}>✕ Cancel Booking</Text>
                  </TouchableOpacity>
                )}

                {selected.paymentStatus === 'unpaid' && selected.status !== 'cancelled' && (
                  <TouchableOpacity
                    style={[s.actionBtn, { backgroundColor: '#1a2a0a', borderColor: '#8bc34a' }]}
                    onPress={async () => {
                      setUpdating(true);
                      try {
                        await updateDoc(doc(db, 'bookings', selected.id), {
                          paymentStatus: 'paid',
                          updatedAt: serverTimestamp(),
                        });
                        setModalVisible(false);
                        Alert.alert('Done', 'Payment marked as paid.');
                      } catch {
                        Alert.alert('Error', 'Could not update payment.');
                      } finally {
                        setUpdating(false);
                      }
                    }}
                    disabled={updating}
                  >
                    <Text style={[s.actionBtnText, { color: '#8bc34a' }]}>💰 Mark as Paid</Text>
                  </TouchableOpacity>
                )}

                <View style={{ height: 20 }} />
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* ── Cancel Reason Modal ── */}
      <Modal visible={cancelModalVisible} animationType="fade" transparent>
        <View style={s.overlay}>
          <View style={[s.modalBox, { maxHeight: 340 }]}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Cancel Booking</Text>
              <TouchableOpacity onPress={() => setCancelModalVisible(false)}>
                <Text style={s.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={s.cancelSubtitle}>Provide a reason for cancellation:</Text>
            <TextInput
              style={s.cancelInput}
              value={cancelReason}
              onChangeText={setCancelReason}
              placeholder="e.g. Barber unavailable, shop closed..."
              placeholderTextColor="#555"
              multiline
              numberOfLines={3}
            />
            <View style={s.cancelBtnRow}>
              <TouchableOpacity
                style={s.cancelGhostBtn}
                onPress={() => setCancelModalVisible(false)}
              >
                <Text style={s.cancelGhostText}>Go Back</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.cancelConfirmBtn, (!cancelReason.trim() || updating) && { opacity: 0.5 }]}
                onPress={() => selected && updateStatus(selected.id, 'cancelled', cancelReason.trim())}
                disabled={!cancelReason.trim() || updating}
              >
                {updating ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={s.cancelConfirmText}>Confirm Cancel</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f0f0f' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 10 },
  centerIcon: { fontSize: 48 },
  centerTitle: { fontSize: 18, fontWeight: 'bold', color: '#fff', textAlign: 'center' },
  centerSub: { fontSize: 13, color: '#888', textAlign: 'center' },
  goBackBtn: { backgroundColor: '#e94560', borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10, marginTop: 8 },
  goBackText: { color: '#fff', fontWeight: 'bold' },
  header: { padding: 16, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: '#1e1e1e' },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  headerSub: { fontSize: 12, color: '#555', marginTop: 2 },
  tabRow: { flexDirection: 'row', backgroundColor: '#1a1a1a', borderBottomWidth: 1, borderBottomColor: '#2a2a2a' },
  tabBtn: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabBtnActive: { borderBottomWidth: 2, borderBottomColor: '#e94560' },
  tabBtnText: { fontSize: 14, color: '#555', fontWeight: '600' },
  tabBtnTextActive: { color: '#e94560' },
  filterRow: { backgroundColor: '#1a1a1a', paddingHorizontal: 12, paddingVertical: 8, flexGrow: 0 },
  filterChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, marginRight: 6, backgroundColor: '#2a2a2a' },
  filterChipActive: { backgroundColor: '#e94560' },
  filterChipText: { fontSize: 12, color: '#888' },
  filterChipTextActive: { color: '#fff', fontWeight: '600' },
  card: { backgroundColor: '#1e1e1e', borderRadius: 10, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#2a2a2a' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  cardService: { fontSize: 15, fontWeight: 'bold', color: '#fff', flex: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  badgeText: { fontSize: 10, fontWeight: 'bold' },
  cardClient: { fontSize: 13, color: '#aaa', marginBottom: 2 },
  cardBarber: { fontSize: 13, color: '#aaa', marginBottom: 6 },
  cardMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metaText: { fontSize: 12, color: '#666' },
  // Stats
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#fff', marginBottom: 12, marginTop: 8 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  statCard: { backgroundColor: '#1e1e1e', borderRadius: 10, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: '#2a2a2a', width: '30%', flexGrow: 1 },
  statNum: { fontSize: 22, fontWeight: 'bold', marginBottom: 4 },
  statLabel: { fontSize: 11, color: '#666', textAlign: 'center' },
  revenueCard: { backgroundColor: '#1a2a1a', borderRadius: 10, padding: 16, borderWidth: 1, borderColor: '#4caf50', alignItems: 'center', marginBottom: 20 },
  revenueLabel: { fontSize: 13, color: '#4caf50', marginBottom: 4 },
  revenueValue: { fontSize: 28, fontWeight: 'bold', color: '#4caf50' },
  recentRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e1e1e', borderRadius: 8, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#2a2a2a' },
  recentName: { fontSize: 14, fontWeight: '600', color: '#fff', marginBottom: 2 },
  recentSub: { fontSize: 12, color: '#666' },
  // Modal
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'flex-end' },
  modalBox: { backgroundColor: '#1a1a1a', borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 20, maxHeight: '88%', borderTopWidth: 2, borderTopColor: '#e94560' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#fff' },
  modalClose: { fontSize: 18, color: '#666', padding: 4 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#2a2a2a' },
  detailLabel: { fontSize: 13, color: '#666' },
  detailValue: { fontSize: 13, color: '#fff', fontWeight: '500' },
  actionTitle: { fontSize: 13, fontWeight: 'bold', color: '#aaa', marginTop: 16, marginBottom: 10, textTransform: 'uppercase', letterSpacing: 1 },
  actionBtn: { borderWidth: 1.5, borderRadius: 10, padding: 14, alignItems: 'center', marginBottom: 8 },
  actionBtnText: { fontSize: 14, fontWeight: 'bold' },
  // Cancel modal
  cancelSubtitle: { fontSize: 14, color: '#888', marginBottom: 12 },
  cancelInput: { backgroundColor: '#2a2a2a', borderRadius: 8, padding: 12, color: '#fff', fontSize: 14, borderWidth: 1, borderColor: '#333', height: 90, textAlignVertical: 'top', marginBottom: 16 },
  cancelBtnRow: { flexDirection: 'row', gap: 10 },
  cancelGhostBtn: { backgroundColor: '#2a2a2a', borderRadius: 8, padding: 13, alignItems: 'center', paddingHorizontal: 20 },
  cancelGhostText: { color: '#aaa', fontWeight: '600' },
  cancelConfirmBtn: { flex: 1, backgroundColor: '#f44336', borderRadius: 8, padding: 13, alignItems: 'center' },
  cancelConfirmText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
});
