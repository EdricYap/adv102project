import { useAuth } from '@/context/AuthContext';
import {
    Barber,
    createBooking,
    getBarbers,
    getServices,
    Service,
} from '@/services/bookingService';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';

type Step = 1 | 2 | 3 | 4;

const TIME_SLOTS = [
  '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
  '13:00', '13:30', '14:00', '14:30', '15:00', '15:30',
  '16:00', '16:30', '17:00', '17:30',
];

function getAvailableDates(count: number): string[] {
  const dates: string[] = [];
  const today = new Date();
  for (let i = 1; i <= count; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    dates.push(d.toISOString().split('T')[0]);
  }
  return dates;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' });
}

export default function BookScreen() {
  const { user } = useAuth();
  const [step, setStep] = useState<Step>(1);
  const [services, setServices] = useState<Service[]>([]);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedBarber, setSelectedBarber] = useState<Barber | null>(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [notes, setNotes] = useState('');
  const [actionStatus, setActionStatus] = useState('');

  const availableDates = getAvailableDates(14);

  useEffect(() => {
    const load = async () => {
      try {
        const [s, b] = await Promise.all([getServices(), getBarbers()]);
        setServices(s);
        setBarbers(b);
      } catch (err) {
        console.log(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const resetForm = () => {
    setStep(1);
    setSelectedService(null);
    setSelectedBarber(null);
    setSelectedDate('');
    setSelectedTime('');
    setNotes('');
    setActionStatus('');
  };

  const handleConfirm = async () => {
    if (!selectedService || !selectedBarber || !selectedDate || !selectedTime) return;
    setSubmitting(true);
      setActionStatus('Submitting...');
    try {
      const id = await createBooking({
        clientId: user!.uid,
        clientName: user!.displayName || 'Client',
        barberId: selectedBarber.id,
        barberName: selectedBarber.fullName,
        serviceId: selectedService.id,
        serviceName: selectedService.name,
        servicePrice: selectedService.price,
        serviceDuration: selectedService.duration,
        appointmentDate: selectedDate,
        appointmentTime: selectedTime,
        status: 'pending',
        paymentStatus: 'unpaid',
        notes: notes.trim() || undefined,
      });
      setActionStatus('Submitted');
      Alert.alert(
        'Booking Submitted!',
        `Your appointment has been booked.\nRef: ${id.slice(0, 8).toUpperCase()}`,
        [
          { text: 'View Bookings', onPress: () => { resetForm(); router.push('/(tabs)/bookings'); } },
          { text: 'Book Again', onPress: resetForm },
        ]
      );
    } catch {
      setActionStatus('');
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerView}>
          <Text style={styles.centerIcon}>✂</Text>
          <Text style={styles.centerTitle}>Sign in to Book</Text>
          <Text style={styles.centerSub}>You need an account to book appointments</Text>
          <TouchableOpacity style={styles.signInBtn} onPress={() => router.push('/auth/login')}>
            <Text style={styles.signInBtnText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerView}>
          <ActivityIndicator color="#e94560" size="large" />
        </View>
      </SafeAreaView>
    );
  }

  // Step indicator
  const StepBar = () => (
    <View style={styles.stepBar}>
      {[1, 2, 3, 4].map((s) => (
        <React.Fragment key={s}>
          <View style={[styles.stepDot, step >= s && styles.stepDotActive]}>
            <Text style={[styles.stepDotText, step >= s && styles.stepDotTextActive]}>{s}</Text>
          </View>
          {s < 4 && <View style={[styles.stepLine, step > s && styles.stepLineActive]} />}
        </React.Fragment>
      ))}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Book Appointment</Text>
      </View>

      <StepBar />

      {/* Step 1 – Choose Service */}
      {step === 1 && (
        <ScrollView style={styles.stepContent}>
          <Text style={styles.stepTitle}>Step 1: Choose a Service</Text>
          {services.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.optionCard, selectedService?.id === item.id && styles.optionCardSelected]}
              onPress={() => setSelectedService(item)}
            >
              <View style={styles.optionLeft}>
                <Text style={styles.optionEmoji}>
                  {item.category === 'Haircut' ? '✂' :
                   item.category === 'Home' ? '🏠' :
                   item.category === 'Beard' ? '🪒' :
                   item.category === 'Shave' ? '🪒' :
                   item.category === 'Package' ? '⭐' : '✂'}
                </Text>
                <View>
                  <Text style={styles.optionName}>{item.name}</Text>
                  <Text style={styles.optionSub}>{item.duration} min</Text>
                </View>
              </View>
              <View style={styles.optionRight}>
                <Text style={styles.optionPrice}>₱{item.price}</Text>
                {selectedService?.id === item.id && <Text style={styles.checkmark}>✓</Text>}
              </View>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={[styles.nextBtn, !selectedService && styles.nextBtnDisabled]}
            onPress={() => setStep(2)}
            disabled={!selectedService}
          >
            <Text style={styles.nextBtnText}>Next →</Text>
          </TouchableOpacity>
          <View style={{ height: 30 }} />
        </ScrollView>
      )}

      {/* Step 2 – Choose Barber */}
      {step === 2 && (
        <ScrollView style={styles.stepContent}>
          <Text style={styles.stepTitle}>Step 2: Choose a Barber</Text>
          {barbers.map((barber) => (
            <TouchableOpacity
              key={barber.id}
              style={[styles.optionCard, selectedBarber?.id === barber.id && styles.optionCardSelected]}
              onPress={() => setSelectedBarber(barber)}
            >
              <View style={styles.barberAvatar}>
                <Text style={styles.barberAvatarText}>{barber.fullName.charAt(0)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.optionName}>{barber.fullName}</Text>
                <Text style={styles.optionSub} numberOfLines={1}>{barber.bio}</Text>
                <Text style={styles.barberRating}>⭐ {barber.rating}</Text>
              </View>
              {selectedBarber?.id === barber.id && <Text style={styles.checkmark}>✓</Text>}
            </TouchableOpacity>
          ))}
          <View style={styles.navRow}>
            <TouchableOpacity style={styles.backBtn} onPress={() => setStep(1)}>
              <Text style={styles.backBtnText}>← Back</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.nextBtn, !selectedBarber && styles.nextBtnDisabled, { flex: 1 }]}
              onPress={() => setStep(3)}
              disabled={!selectedBarber}
            >
              <Text style={styles.nextBtnText}>Next →</Text>
            </TouchableOpacity>
          </View>
          <View style={{ height: 30 }} />
        </ScrollView>
      )}

      {/* Step 3 – Date & Time */}
      {step === 3 && (
        <ScrollView style={styles.stepContent}>
          <Text style={styles.stepTitle}>Step 3: Pick Date & Time</Text>

          <Text style={styles.subLabel}>Select Date</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
            {availableDates.map((date) => (
              <TouchableOpacity
                key={date}
                style={[styles.dateChip, selectedDate === date && styles.dateChipSelected]}
                onPress={() => setSelectedDate(date)}
              >
                <Text style={[styles.dateChipText, selectedDate === date && styles.dateChipTextSelected]}>
                  {formatDate(date)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {selectedDate !== '' && (
            <>
              <Text style={styles.subLabel}>Select Time</Text>
              <View style={styles.timesGrid}>
                {TIME_SLOTS.map((time) => (
                  <TouchableOpacity
                    key={time}
                    style={[styles.timeChip, selectedTime === time && styles.timeChipSelected]}
                    onPress={() => setSelectedTime(time)}
                  >
                    <Text style={[styles.timeChipText, selectedTime === time && styles.timeChipTextSelected]}>
                      {time}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          <View style={styles.navRow}>
            <TouchableOpacity style={styles.backBtn} onPress={() => setStep(2)}>
              <Text style={styles.backBtnText}>← Back</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.nextBtn, (!selectedDate || !selectedTime) && styles.nextBtnDisabled, { flex: 1 }]}
              onPress={() => setStep(4)}
              disabled={!selectedDate || !selectedTime}
            >
              <Text style={styles.nextBtnText}>Next →</Text>
            </TouchableOpacity>
          </View>
          <View style={{ height: 30 }} />
        </ScrollView>
      )}

      {/* Step 4 – Confirm */}
      {step === 4 && (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
        <ScrollView
          style={styles.stepContent}
          keyboardShouldPersistTaps="handled"
          onScrollBeginDrag={Keyboard.dismiss}
        >
          <Text style={styles.stepTitle}>Step 4: Confirm Booking</Text>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryHeading}>Booking Summary</Text>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Service</Text>
              <Text style={styles.summaryValue}>{selectedService?.name}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Barber</Text>
              <Text style={styles.summaryValue}>{selectedBarber?.fullName}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Date</Text>
              <Text style={styles.summaryValue}>{formatDate(selectedDate)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Time</Text>
              <Text style={styles.summaryValue}>{selectedTime}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Duration</Text>
              <Text style={styles.summaryValue}>{selectedService?.duration} min</Text>
            </View>
            <View style={[styles.summaryRow, { borderBottomWidth: 0, marginTop: 8 }]}>
              <Text style={[styles.summaryLabel, { fontWeight: 'bold', color: '#fff' }]}>Total</Text>
              <Text style={[styles.summaryValue, { color: '#e94560', fontSize: 18, fontWeight: 'bold' }]}>
                ₱{selectedService?.price}
              </Text>
            </View>
          </View>

          <Text style={styles.subLabel}>Notes (optional)</Text>
          <TextInput
            style={[styles.notesInput]}
            value={notes}
            onChangeText={setNotes}
            placeholder="Any special requests..."
            placeholderTextColor="#555"
            multiline
            numberOfLines={3}
          />

          {actionStatus ? (
            <View style={styles.actionStatusBox}>
              <Text style={styles.actionStatusText}>{actionStatus}</Text>
            </View>
          ) : null}

          <View style={styles.navRow}>
            <TouchableOpacity style={styles.backBtn} onPress={() => setStep(3)}>
              <Text style={styles.backBtnText}>← Back</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.nextBtn, { flex: 1 }, submitting && { opacity: 0.6 }]}
              onPress={handleConfirm}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.nextBtnText}>Confirm Booking</Text>
              )}
            </TouchableOpacity>
          </View>
          <View style={{ height: 30 }} />
        </ScrollView>
        </KeyboardAvoidingView>
      )}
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
  centerTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  centerSub: { fontSize: 14, color: '#888', textAlign: 'center' },
  signInBtn: {
    backgroundColor: '#e94560',
    borderRadius: 8,
    paddingHorizontal: 32,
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
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  stepBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 14,
    backgroundColor: '#1a1a1a',
  },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#2a2a2a',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
  },
  stepDotActive: {
    backgroundColor: '#e94560',
    borderColor: '#e94560',
  },
  stepDotText: { fontSize: 12, fontWeight: 'bold', color: '#555' },
  stepDotTextActive: { color: '#fff' },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#2a2a2a',
    marginHorizontal: 4,
  },
  stepLineActive: { backgroundColor: '#e94560' },
  stepContent: {
    flex: 1,
    padding: 16,
  },
  stepTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 16,
  },
  optionCard: {
    backgroundColor: '#1e1e1e',
    borderRadius: 10,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#2a2a2a',
    gap: 12,
  },
  optionCardSelected: {
    borderColor: '#e94560',
    backgroundColor: '#2a1a1e',
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  optionEmoji: { fontSize: 26 },
  optionName: { fontSize: 15, fontWeight: '600', color: '#fff', marginBottom: 2 },
  optionSub: { fontSize: 12, color: '#666' },
  optionRight: { alignItems: 'flex-end', gap: 4 },
  optionPrice: { fontSize: 16, fontWeight: 'bold', color: '#e94560' },
  checkmark: { fontSize: 18, color: '#e94560', fontWeight: 'bold' },
  barberAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#e94560',
    justifyContent: 'center',
    alignItems: 'center',
  },
  barberAvatarText: { fontSize: 18, fontWeight: 'bold', color: '#fff' },
  barberRating: { fontSize: 12, color: '#f5a623', marginTop: 2 },
  subLabel: {
    fontSize: 13,
    color: '#aaa',
    marginBottom: 10,
    fontWeight: '600',
  },
  dateChip: {
    backgroundColor: '#1e1e1e',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  dateChipSelected: {
    backgroundColor: '#e94560',
    borderColor: '#e94560',
  },
  dateChipText: { fontSize: 13, color: '#888' },
  dateChipTextSelected: { color: '#fff', fontWeight: '600' },
  timesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  timeChip: {
    backgroundColor: '#1e1e1e',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#2a2a2a',
    minWidth: '30%',
    alignItems: 'center',
  },
  timeChipSelected: {
    backgroundColor: '#e94560',
    borderColor: '#e94560',
  },
  timeChipText: { fontSize: 14, color: '#888' },
  timeChipTextSelected: { color: '#fff', fontWeight: '600' },
  summaryCard: {
    backgroundColor: '#1e1e1e',
    borderRadius: 10,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  summaryHeading: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  summaryLabel: { fontSize: 13, color: '#888' },
  summaryValue: { fontSize: 13, color: '#fff', fontWeight: '500' },
  notesInput: {
    backgroundColor: '#1e1e1e',
    borderRadius: 8,
    padding: 12,
    color: '#fff',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#2a2a2a',
    height: 80,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  actionStatusBox: {
    marginBottom: 14,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#4caf50',
    backgroundColor: '#142024',
  },
  actionStatusText: {
    color: '#c8e6c9',
    fontWeight: '700',
    textAlign: 'center',
  },
  navRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  backBtn: {
    backgroundColor: '#1e1e1e',
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2a2a2a',
    paddingHorizontal: 20,
  },
  backBtnText: { color: '#aaa', fontWeight: '600' },
  nextBtn: {
    backgroundColor: '#e94560',
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
  },
  nextBtnDisabled: { backgroundColor: '#3a1a1e', opacity: 0.5 },
  nextBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
});
