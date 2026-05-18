import { useAuth } from '@/context/AuthContext';
import {
    Booking,
    cancelBooking,
    createPayment,
    getPaymentByBooking,
    Payment,
    submitReview,
    subscribeToUserBookings,
} from '@/services/bookingService';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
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

type FilterTab = 'all' | 'pending' | 'confirmed' | 'completed' | 'cancelled';

const STATUS_COLORS: Record<string, string> = {
  pending: '#ff9800',
  confirmed: '#2196f3',
  in_progress: '#9c27b0',
  completed: '#4caf50',
  cancelled: '#f44336',
};

// Compress proof image to base64 — works on both native (URI string) and web (File)
function compressProofToBase64(source: string | File, quality: number): Promise<string> {
  if (typeof source !== 'string') {
    // Web: canvas compression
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
  // Native: XHR + FileReader
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.onload = () => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('FileReader failed'));
      reader.readAsDataURL(xhr.response);
    };
    xhr.onerror = () => reject(new Error('Failed to fetch image'));
    xhr.responseType = 'blob';
    xhr.open('GET', source, true);
    xhr.send(null);
  });
}

export default function BookingsScreen() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterTab>('all');

  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [detailVisible, setDetailVisible] = useState(false);
  const [cancelVisible, setCancelVisible] = useState(false);
  const [paymentVisible, setPaymentVisible] = useState(false);
  const [reviewVisible, setReviewVisible] = useState(false);

  const [cancelReason, setCancelReason] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'gcash' | 'card'>('gcash');
  const [proofImage, setProofImage] = useState<string | null>(null);
  const [proofFile, setProofFile] = useState<File | null>(null); // web only
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [existingPayment, setExistingPayment] = useState<Payment | null>(null);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    const unsub = subscribeToUserBookings(user.uid, (data) => {
      setBookings(data);
      setLoading(false);
    });
    return unsub;
  }, [user]);

  const filtered = filter === 'all' ? bookings : bookings.filter((b) => b.status === filter);

  const openDetail = async (booking: Booking) => {
    setSelectedBooking(booking);
    setDetailVisible(true);
    try {
      const p = await getPaymentByBooking(booking.id);
      setExistingPayment(p);
    } catch {
      setExistingPayment(null);
    }
  };

  const handleCancel = async () => {
    if (!cancelReason.trim()) {
      Alert.alert('Required', 'Please enter a reason for cancellation.');
      return;
    }
    setActionLoading(true);
    try {
      await cancelBooking(selectedBooking!.id, user!.uid, cancelReason.trim());
      setCancelVisible(false);
      setDetailVisible(false);
      setCancelReason('');
      Alert.alert('Done', 'Booking has been cancelled.');
    } catch {
      Alert.alert('Error', 'Could not cancel booking.');
    } finally {
      setActionLoading(false);
    }
  };

  const pickImage = async () => {
    if (Platform.OS === 'web') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = (e: any) => {
        const file: File = e.target.files[0];
        if (!file) return;
        setProofFile(file);
        setProofImage(URL.createObjectURL(file));
      };
      input.click();
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.5,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      setProofFile(null);
      const asset = result.assets[0];
      // Store base64 directly for native — no further compression needed
      const b64 = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
      setProofImage(b64);
    }
  };

  const handlePayment = async () => {
    if (!selectedBooking) return;
    setActionLoading(true);
    try {
      let proofImageURL: string | undefined;

      if (proofImage) {
        if (Platform.OS === 'web' && proofFile) {
          // Web: compress File via canvas
          proofImageURL = await compressProofToBase64(proofFile, 0.6);
        } else {
          // Native: already base64 from ImagePicker
          proofImageURL = proofImage;
        }
      }

      await createPayment({
        bookingId: selectedBooking.id,
        clientId: user!.uid,
        barberId: selectedBooking.barberId,
        amount: selectedBooking.servicePrice,
        method: paymentMethod,
        status: 'paid',
        proofImageURL,
      });

      setPaymentVisible(false);
      setDetailVisible(false);
      setProofImage(null);
      setProofFile(null);
      Alert.alert('Payment Submitted!', 'Your payment has been recorded.');
    } catch (error: any) {
      console.log('Payment error:', error);
      Alert.alert('Error', error?.message || 'Could not submit payment.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReview = async () => {
    if (!reviewComment.trim()) {
      Alert.alert('Required', 'Please write a comment.');
      return;
    }
    setActionLoading(true);
    try {
      await submitReview({
        bookingId: selectedBooking!.id,
        clientId: user!.uid,
        clientName: user!.displayName || 'Client',
        barberId: selectedBooking!.barberId,
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setReviewVisible(false);
      setDetailVisible(false);
      setReviewComment('');
      setReviewRating(5);
      Alert.alert('Thanks!', 'Your review has been submitted.');
    } catch {
      Alert.alert('Error', 'Could not submit review.');
    } finally {
      setActionLoading(false);
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerView}>
          <Text style={styles.centerIcon}>📋</Text>
          <Text style={styles.centerTitle}>Sign in to view bookings</Text>
          <TouchableOpacity style={styles.signInBtn} onPress={() => router.push('/auth/login')}>
            <Text style={styles.signInBtnText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const renderBooking = ({ item }: { item: Booking }) => (
    <TouchableOpacity style={styles.bookingCard} onPress={() => openDetail(item)}>
      <View style={styles.bookingCardTop}>
        <Text style={styles.bookingService}>{item.serviceName}</Text>
        <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[item.status] + '22' }]}>
          <Text style={[styles.statusText, { color: STATUS_COLORS[item.status] }]}>
            {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
          </Text>
        </View>
      </View>
      <Text style={styles.bookingBarber}>with {item.barberName}</Text>
      <View style={styles.bookingMeta}>
        <Text style={styles.bookingMetaText}>📅 {item.appointmentDate}</Text>
        <Text style={styles.bookingMetaText}>🕐 {item.appointmentTime}</Text>
        <Text style={styles.bookingMetaText}>₱{item.servicePrice}</Text>
      </View>
      <View style={styles.paymentRow}>
        <Text style={styles.paymentLabel}>Payment: </Text>
        <Text style={[
          styles.paymentStatus,
          { color: item.paymentStatus === 'paid' ? '#4caf50' : '#ff9800' }
        ]}>
          {item.paymentStatus.toUpperCase()}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Bookings</Text>
      </View>

      {/* Filter tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
        {(['all', 'pending', 'confirmed', 'completed', 'cancelled'] as FilterTab[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.filterTab, filter === tab && styles.filterTabActive]}
            onPress={() => setFilter(tab)}
          >
            <Text style={[styles.filterTabText, filter === tab && styles.filterTabTextActive]}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <View style={styles.centerView}>
          <ActivityIndicator color="#e94560" size="large" />
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.centerView}>
          <Text style={styles.centerIcon}>📋</Text>
          <Text style={styles.centerTitle}>No bookings found</Text>
          {filter === 'all' && (
            <TouchableOpacity style={styles.signInBtn} onPress={() => router.push('/(tabs)/book')}>
              <Text style={styles.signInBtnText}>Book Now</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={renderBooking}
          contentContainerStyle={{ padding: 16 }}
        />
      )}

      {/* Detail Modal */}
      <Modal visible={detailVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Booking Details</Text>
              <TouchableOpacity onPress={() => setDetailVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView>
              {selectedBooking && (
                <>
                  {[
                    ['Service', selectedBooking.serviceName],
                    ['Barber', selectedBooking.barberName],
                    ['Date', selectedBooking.appointmentDate],
                    ['Time', selectedBooking.appointmentTime],
                    ['Duration', `${selectedBooking.serviceDuration} min`],
                    ['Price', `₱${selectedBooking.servicePrice}`],
                    ['Status', selectedBooking.status.toUpperCase()],
                    ['Payment', selectedBooking.paymentStatus.toUpperCase()],
                  ].map(([label, value]) => (
                    <View key={label} style={styles.detailRow}>
                      <Text style={styles.detailLabel}>{label}</Text>
                      <Text style={styles.detailValue}>{value}</Text>
                    </View>
                  ))}

                  {selectedBooking.notes ? (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Notes</Text>
                      <Text style={styles.detailValue}>{selectedBooking.notes}</Text>
                    </View>
                  ) : null}

                  {existingPayment && (
                    <View style={styles.paymentInfoBox}>
                      <Text style={styles.paymentInfoTitle}>✅ Payment Recorded</Text>
                      <Text style={styles.paymentInfoText}>Method: {existingPayment.method.toUpperCase()}</Text>
                      <Text style={styles.paymentInfoText}>Amount: ₱{existingPayment.amount}</Text>
                      {existingPayment.proofImageURL && (
                        <Image
                          source={{ uri: existingPayment.proofImageURL }}
                          style={styles.proofImg}
                          resizeMode="cover"
                        />
                      )}
                    </View>
                  )}

                  <View style={styles.actionBtns}>
                    {(selectedBooking.status === 'pending' || selectedBooking.status === 'confirmed') && (
                      <TouchableOpacity
                        style={styles.cancelBtn}
                        onPress={() => { setDetailVisible(false); setCancelVisible(true); }}
                      >
                        <Text style={styles.cancelBtnText}>Cancel Booking</Text>
                      </TouchableOpacity>
                    )}
                    {selectedBooking.status !== 'cancelled' && selectedBooking.paymentStatus === 'unpaid' && (
                      <TouchableOpacity
                        style={styles.payBtn}
                        onPress={() => { setDetailVisible(false); setPaymentVisible(true); }}
                      >
                        <Text style={styles.payBtnText}>Submit Payment</Text>
                      </TouchableOpacity>
                    )}
                    {selectedBooking.status === 'completed' && (
                      <TouchableOpacity
                        style={styles.reviewBtn}
                        onPress={() => { setDetailVisible(false); setReviewVisible(true); }}
                      >
                        <Text style={styles.reviewBtnText}>Leave a Review</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Cancel Modal */}
      <Modal visible={cancelVisible} animationType="fade" transparent>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={Keyboard.dismiss}>
          <View style={[styles.modalBox, { maxHeight: 360 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Cancel Booking</Text>
              <TouchableOpacity onPress={() => setCancelVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>Please tell us why you're cancelling:</Text>
            <TextInput
              style={styles.modalInput}
              value={cancelReason}
              onChangeText={setCancelReason}
              placeholder="Reason for cancellation..."
              placeholderTextColor="#555"
              multiline
              numberOfLines={3}
            />
            <View style={styles.modalBtnRow}>
              <TouchableOpacity style={styles.modalBtnGhost} onPress={() => setCancelVisible(false)}>
                <Text style={styles.modalBtnGhostText}>Keep It</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.cancelBtn, { flex: 1 }]}
                onPress={handleCancel}
                disabled={actionLoading}
              >
                {actionLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.cancelBtnText}>Cancel It</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Payment Modal */}
      <Modal visible={paymentVisible} animationType="slide" transparent>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={Keyboard.dismiss}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Submit Payment</Text>
              <TouchableOpacity onPress={() => { setPaymentVisible(false); setProofImage(null); setProofFile(null); }}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView>
              <Text style={styles.modalSub}>Amount: ₱{selectedBooking?.servicePrice}</Text>

              <Text style={styles.subLabel}>Payment Method</Text>
              <View style={styles.methodRow}>
                {(['gcash', 'cash', 'card'] as const).map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[styles.methodChip, paymentMethod === m && styles.methodChipSelected]}
                    onPress={() => setPaymentMethod(m)}
                  >
                    <Text style={[styles.methodText, paymentMethod === m && { color: '#fff' }]}>
                      {m === 'gcash' ? '📱 GCash' : m === 'cash' ? '💵 Cash' : '💳 Card'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.subLabel, { marginTop: 12 }]}>Upload Proof</Text>
              <TouchableOpacity style={styles.uploadBox} onPress={pickImage}>
                {proofImage ? (
                  <Image source={{ uri: proofImage }} style={styles.proofPreview} resizeMode="cover" />
                ) : (
                  <>
                    <Text style={styles.uploadIcon}>📷</Text>
                    <Text style={styles.uploadText}>Tap to upload screenshot</Text>
                  </>
                )}
              </TouchableOpacity>

              <View style={styles.modalBtnRow}>
                <TouchableOpacity style={styles.modalBtnGhost} onPress={() => setPaymentVisible(false)}>
                  <Text style={styles.modalBtnGhostText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.payBtn, { flex: 1 }]}
                  onPress={handlePayment}
                  disabled={actionLoading}
                >
                  {actionLoading ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <ActivityIndicator color="#fff" size="small" />
                      <Text style={styles.payBtnText}>
                        {proofImage ? 'Uploading...' : 'Submitting...'}
                      </Text>
                    </View>
                  ) : (
                    <Text style={styles.payBtnText}>Submit</Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Review Modal */}
      <Modal visible={reviewVisible} animationType="fade" transparent>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={Keyboard.dismiss}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Leave a Review</Text>
              <TouchableOpacity onPress={() => setReviewVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.subLabel}>Rating</Text>
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setReviewRating(star)}>
                  <Text style={[styles.star, star <= reviewRating && styles.starActive]}>★</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.subLabel}>Comment</Text>
            <TextInput
              style={styles.modalInput}
              value={reviewComment}
              onChangeText={setReviewComment}
              placeholder="Share your experience..."
              placeholderTextColor="#555"
              multiline
              numberOfLines={4}
            />
            <View style={styles.modalBtnRow}>
              <TouchableOpacity style={styles.modalBtnGhost} onPress={() => setReviewVisible(false)}>
                <Text style={styles.modalBtnGhostText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.reviewBtn, { flex: 1 }]}
                onPress={handleReview}
                disabled={actionLoading}
              >
                {actionLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.reviewBtnText}>Submit</Text>}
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
  centerView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    gap: 12,
  },
  centerIcon: { fontSize: 48 },
  centerTitle: { fontSize: 18, fontWeight: 'bold', color: '#fff', textAlign: 'center' },
  signInBtn: {
    backgroundColor: '#e94560',
    borderRadius: 8,
    paddingHorizontal: 28,
    paddingVertical: 12,
    marginTop: 8,
  },
  signInBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  header: {
    padding: 16,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1e1e1e',
  },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  filterRow: {
    backgroundColor: '#1a1a1a',
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexGrow: 0,
  },
  filterTab: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 6,
    marginRight: 6,
    backgroundColor: '#2a2a2a',
  },
  filterTabActive: { backgroundColor: '#e94560' },
  filterTabText: { fontSize: 13, color: '#888' },
  filterTabTextActive: { color: '#fff', fontWeight: '600' },
  bookingCard: {
    backgroundColor: '#1e1e1e',
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  bookingCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  bookingService: { fontSize: 16, fontWeight: 'bold', color: '#fff', flex: 1 },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  statusText: { fontSize: 11, fontWeight: 'bold' },
  bookingBarber: { fontSize: 13, color: '#888', marginBottom: 8, fontStyle: 'italic' },
  bookingMeta: { flexDirection: 'row', gap: 12, marginBottom: 6 },
  bookingMetaText: { fontSize: 12, color: '#aaa' },
  paymentRow: { flexDirection: 'row', alignItems: 'center' },
  paymentLabel: { fontSize: 12, color: '#666' },
  paymentStatus: { fontSize: 12, fontWeight: 'bold' },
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
    maxHeight: '85%',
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
  modalSub: { fontSize: 14, color: '#888', marginBottom: 14 },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  detailLabel: { fontSize: 13, color: '#666' },
  detailValue: { fontSize: 13, color: '#fff', fontWeight: '500', maxWidth: '60%', textAlign: 'right' },
  paymentInfoBox: {
    backgroundColor: '#0d2a0d',
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#4caf50',
  },
  paymentInfoTitle: { fontSize: 13, fontWeight: 'bold', color: '#4caf50', marginBottom: 6 },
  paymentInfoText: { fontSize: 13, color: '#aaa', marginBottom: 2 },
  proofImg: { width: '100%', height: 150, borderRadius: 6, marginTop: 8 },
  actionBtns: { marginTop: 16, gap: 8 },
  cancelBtn: {
    backgroundColor: '#f44336',
    borderRadius: 8,
    padding: 13,
    alignItems: 'center',
  },
  cancelBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  payBtn: {
    backgroundColor: '#2196f3',
    borderRadius: 8,
    padding: 13,
    alignItems: 'center',
  },
  payBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  reviewBtn: {
    backgroundColor: '#f5a623',
    borderRadius: 8,
    padding: 13,
    alignItems: 'center',
  },
  reviewBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  subLabel: { fontSize: 13, color: '#aaa', marginBottom: 8, fontWeight: '600' },
  methodRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  methodChip: {
    flex: 1,
    backgroundColor: '#2a2a2a',
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
  },
  methodChipSelected: { backgroundColor: '#e94560', borderColor: '#e94560' },
  methodText: { fontSize: 13, color: '#888' },
  uploadBox: {
    backgroundColor: '#2a2a2a',
    borderRadius: 8,
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
    borderStyle: 'dashed',
    marginBottom: 16,
  },
  uploadIcon: { fontSize: 30, marginBottom: 6 },
  uploadText: { fontSize: 13, color: '#555' },
  proofPreview: { width: '100%', height: '100%', borderRadius: 8 },
  starsRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  star: { fontSize: 34, color: '#333' },
  starActive: { color: '#f5a623' },
  modalInput: {
    backgroundColor: '#2a2a2a',
    borderRadius: 8,
    padding: 12,
    color: '#fff',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#333',
    height: 90,
    textAlignVertical: 'top',
    marginBottom: 16,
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
});
