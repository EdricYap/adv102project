/**
 * Booking Service – all Firestore operations for SmootheFade Away
 * Collections used:
 *   1. users          – client & barber profiles
 *   2. barbers        – barber details, availability
 *   3. services       – haircut/service catalog
 *   4. bookings       – core transaction collection
 *   5. reviews        – post-booking reviews
 *   6. payments       – payment records per booking
 *   7. notifications  – in-app notifications
 *   8. activityLogs   – audit trail for all actions
 */

import { db } from '@/config/firebase';
import {
    addDoc,
    collection,
    doc,
    DocumentSnapshot,
    getDoc,
    getDocs,
    onSnapshot,
    query,
    serverTimestamp,
    Timestamp,
    updateDoc,
    where
} from 'firebase/firestore';

// ─── Types ────────────────────────────────────────────────────────────────────

export type BookingStatus = 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';

export interface Service {
  id: string;
  name: string;
  description: string;
  duration: number; // minutes
  price: number;
  imageURL?: string;
  category: string;
  isActive: boolean;
}

export interface Barber {
  id: string;
  userId: string;
  fullName: string;
  bio: string;
  photoURL?: string;
  specialties: string[];
  rating: number;
  totalReviews: number;
  isAvailable: boolean;
  workingHours: { start: string; end: string };
  workingDays: number[]; // 0=Sun, 1=Mon, ...
}

export interface Booking {
  id: string;
  clientId: string;
  clientName: string;
  barberId: string;
  barberName: string;
  serviceId: string;
  serviceName: string;
  servicePrice: number;
  serviceDuration: number;
  appointmentDate: string; // ISO date string YYYY-MM-DD
  appointmentTime: string; // HH:MM
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  notes?: string;
  proofImageURL?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  completedAt?: Timestamp | null;
  cancelledAt?: Timestamp | null;
  cancellationReason?: string;
}

export interface Review {
  id: string;
  bookingId: string;
  clientId: string;
  clientName: string;
  barberId: string;
  rating: number;
  comment: string;
  createdAt: Timestamp | null;
}

export interface Payment {
  id: string;
  bookingId: string;
  clientId: string;
  barberId: string;
  amount: number;
  method: 'cash' | 'gcash' | 'card';
  status: PaymentStatus;
  proofImageURL?: string;
  proofBase64?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'booking' | 'payment' | 'review' | 'system';
  isRead: boolean;
  relatedId?: string;
  createdAt: Timestamp | null;
}

// ─── Helper ───────────────────────────────────────────────────────────────────

function snapToData<T>(snap: DocumentSnapshot): T | null {
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as T;
}

// ─── Services ─────────────────────────────────────────────────────────────────

export async function getServices(): Promise<Service[]> {
  const q = query(collection(db, 'services'), where('isActive', '==', true));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Service));
}

// ─── Barbers ──────────────────────────────────────────────────────────────────

export async function getBarbers(): Promise<Barber[]> {
  const q = query(collection(db, 'barbers'), where('isAvailable', '==', true));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Barber));
}

export async function getBarberById(barberId: string): Promise<Barber | null> {
  const snap = await getDoc(doc(db, 'barbers', barberId));
  return snapToData<Barber>(snap);
}

// ─── Bookings (Core Transactions) ─────────────────────────────────────────────

export async function createBooking(data: Omit<Booking, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const ref = await addDoc(collection(db, 'bookings'), {
    ...data,
    status: 'pending' as BookingStatus,
    paymentStatus: 'unpaid' as PaymentStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Log the transaction
  await addDoc(collection(db, 'activityLogs'), {
    userId: data.clientId,
    action: 'BOOKING_CREATED',
    description: `Booking created for ${data.serviceName} with ${data.barberName}`,
    relatedId: ref.id,
    timestamp: serverTimestamp(),
  });

  // Send notification to client
  await addDoc(collection(db, 'notifications'), {
    userId: data.clientId,
    title: 'Booking Received!',
    message: `Your appointment for ${data.serviceName} on ${data.appointmentDate} at ${data.appointmentTime} is pending confirmation.`,
    type: 'booking',
    isRead: false,
    relatedId: ref.id,
    createdAt: serverTimestamp(),
  });

  return ref.id;
}

export async function updateBookingStatus(
  bookingId: string,
  status: BookingStatus,
  userId: string,
  extra?: Partial<Booking>
): Promise<void> {
  const updates: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
    ...extra,
  };

  if (status === 'completed') updates.completedAt = serverTimestamp();
  if (status === 'cancelled') updates.cancelledAt = serverTimestamp();

  await updateDoc(doc(db, 'bookings', bookingId), updates);

  await addDoc(collection(db, 'activityLogs'), {
    userId,
    action: `BOOKING_${status.toUpperCase()}`,
    description: `Booking status updated to ${status}`,
    relatedId: bookingId,
    timestamp: serverTimestamp(),
  });
}

export async function cancelBooking(bookingId: string, userId: string, reason: string): Promise<void> {
  await updateBookingStatus(bookingId, 'cancelled', userId, { cancellationReason: reason });

  // Notify client
  const bookingSnap = await getDoc(doc(db, 'bookings', bookingId));
  const booking = bookingSnap.data();
  if (booking) {
    await addDoc(collection(db, 'notifications'), {
      userId: booking.clientId,
      title: 'Booking Cancelled',
      message: `Your booking has been cancelled. Reason: ${reason}`,
      type: 'booking',
      isRead: false,
      relatedId: bookingId,
      createdAt: serverTimestamp(),
    });
  }
}

export function subscribeToUserBookings(
  userId: string,
  callback: (bookings: Booking[]) => void
) {
  // No orderBy to avoid requiring a composite Firestore index
  const q = query(
    collection(db, 'bookings'),
    where('clientId', '==', userId)
  );
  return onSnapshot(q, (snap) => {
    const bookings = snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as Booking))
      .sort((a, b) => {
        const aTime = a.createdAt?.seconds ?? 0;
        const bTime = b.createdAt?.seconds ?? 0;
        return bTime - aTime;
      });
    callback(bookings);
  });
}

export function subscribeToAllBookings(callback: (bookings: Booking[]) => void) {
  // No orderBy to avoid requiring a composite Firestore index
  const q = query(collection(db, 'bookings'));
  return onSnapshot(q, (snap) => {
    const bookings = snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as Booking))
      .sort((a, b) => {
        const aTime = a.createdAt?.seconds ?? 0;
        const bTime = b.createdAt?.seconds ?? 0;
        return bTime - aTime;
      });
    callback(bookings);
  });
}

// ─── Payments ─────────────────────────────────────────────────────────────────

export async function createPayment(data: Omit<Payment, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  // Strip undefined values — Firestore rejects them
  const payload: Record<string, unknown> = {
    bookingId: data.bookingId,
    clientId: data.clientId,
    barberId: data.barberId,
    amount: data.amount,
    method: data.method,
    status: data.status,
    proofImageURL: data.proofImageURL ?? null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const ref = await addDoc(collection(db, 'payments'), payload);

  // Update booking payment status
  await updateDoc(doc(db, 'bookings', data.bookingId), {
    paymentStatus: data.status,
    proofImageURL: data.proofImageURL ?? null,
    updatedAt: serverTimestamp(),
  });

  // Notify client
  await addDoc(collection(db, 'notifications'), {
    userId: data.clientId,
    title: 'Payment Submitted!',
    message: `Your payment of ₱${data.amount} via ${data.method.toUpperCase()} has been recorded.`,
    type: 'payment',
    isRead: false,
    relatedId: ref.id,
    createdAt: serverTimestamp(),
  });

  await addDoc(collection(db, 'activityLogs'), {
    userId: data.clientId,
    action: 'PAYMENT_CREATED',
    description: `Payment of ₱${data.amount} via ${data.method}`,
    relatedId: ref.id,
    timestamp: serverTimestamp(),
  });

  return ref.id;
}

export async function getPaymentByBooking(bookingId: string): Promise<Payment | null> {
  const q = query(collection(db, 'payments'), where('bookingId', '==', bookingId));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const d = snap.docs[0];
  return { id: d.id, ...d.data() } as Payment;
}

// ─── Reviews ──────────────────────────────────────────────────────────────────

export async function submitReview(data: Omit<Review, 'id' | 'createdAt'>): Promise<void> {
  await addDoc(collection(db, 'reviews'), {
    ...data,
    createdAt: serverTimestamp(),
  });

  // Update barber rating
  const reviewsSnap = await getDocs(
    query(collection(db, 'reviews'), where('barberId', '==', data.barberId))
  );
  const total = reviewsSnap.size;
  const sum = reviewsSnap.docs.reduce((acc, d) => acc + (d.data().rating || 0), 0);
  const avgRating = total > 0 ? sum / total : data.rating;

  await updateDoc(doc(db, 'barbers', data.barberId), {
    rating: Math.round(avgRating * 10) / 10,
    totalReviews: total,
  });

  await addDoc(collection(db, 'activityLogs'), {
    userId: data.clientId,
    action: 'REVIEW_SUBMITTED',
    description: `Review submitted for barber ${data.barberId} – ${data.rating} stars`,
    relatedId: data.bookingId,
    timestamp: serverTimestamp(),
  });
}

export async function getBarberReviews(barberId: string): Promise<Review[]> {
  const q = query(
    collection(db, 'reviews'),
    where('barberId', '==', barberId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() } as Review))
    .sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
}

// ─── Notifications ────────────────────────────────────────────────────────────

export function subscribeToNotifications(
  userId: string,
  callback: (notifications: Notification[]) => void
) {
  // No orderBy to avoid requiring a composite Firestore index
  const q = query(
    collection(db, 'notifications'),
    where('userId', '==', userId)
  );
  return onSnapshot(q, (snap) => {
    const notifs = snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as Notification))
      .sort((a, b) => {
        const aTime = a.createdAt?.seconds ?? 0;
        const bTime = b.createdAt?.seconds ?? 0;
        return bTime - aTime;
      });
    callback(notifs);
  });
}

export async function markNotificationRead(notifId: string): Promise<void> {
  await updateDoc(doc(db, 'notifications', notifId), { isRead: true });
}

// ─── Seed Data ────────────────────────────────────────────────────────────────

export async function seedInitialData(): Promise<void> {
  // Seed services – delete old ones and re-seed with the correct two services
  const servicesSnap = await getDocs(collection(db, 'services'));

  // Check if we already have all three correct services
  const existingNames = servicesSnap.docs.map((d) => d.data().name as string);
  const hasCorrectServices =
    existingNames.includes('Walk-in Haircut') &&
    existingNames.includes('Booking Haircut') &&
    existingNames.includes('In-Home Service');

  if (!hasCorrectServices) {
    // Delete any old services
    for (const d of servicesSnap.docs) {
      const { deleteDoc, doc: docRef } = await import('firebase/firestore');
      await deleteDoc(docRef(db, 'services', d.id));
    }
    // Add the three correct services
    const services = [
      {
        name: 'Walk-in Haircut',
        description: 'Drop in anytime — no appointment needed. Fresh cut on the spot.',
        duration: 30,
        price: 200,
        category: 'Haircut',
        isActive: true,
      },
      {
        name: 'Booking Haircut',
        description: 'Reserve your slot in advance and skip the wait. Priority service.',
        duration: 45,
        price: 250,
        category: 'Haircut',
        isActive: true,
      },
      {
        name: 'In-Home Service',
        description: 'We come to you! Professional haircut at the comfort of your home.',
        duration: 60,
        price: 350,
        category: 'Home',
        isActive: true,
      },
    ];
    for (const s of services) {
      await addDoc(collection(db, 'services'), { ...s, createdAt: serverTimestamp() });
    }
  }

  // Seed barbers – re-seed if names don't match
  const barbersSnap = await getDocs(collection(db, 'barbers'));
  const existingBarberNames = barbersSnap.docs.map((d) => d.data().fullName as string);
  const hasCorrectBarbers =
    existingBarberNames.includes('Edric Yap') &&
    existingBarberNames.includes('Ronnel Magpuyo') &&
    existingBarberNames.includes('Mark Suyko');

  if (!hasCorrectBarbers) {
    for (const d of barbersSnap.docs) {
      const { deleteDoc, doc: docRef } = await import('firebase/firestore');
      await deleteDoc(docRef(db, 'barbers', d.id));
    }
    const barbers = [
      {
        userId: 'barber_001',
        fullName: 'Edric Yap',
        bio: 'Specializes in clean fades and modern cuts. Known for precision and attention to detail.',
        specialties: ['Walk-in Haircut', 'Booking Haircut', 'In-Home Service'],
        rating: 4.9,
        totalReviews: 128,
        isAvailable: true,
        workingHours: { start: '09:00', end: '18:00' },
        workingDays: [1, 2, 3, 4, 5, 6],
      },
      {
        userId: 'barber_002',
        fullName: 'Ronnel Magpuyo',
        bio: 'Master of fades and tapers. Friendly service with a great eye for style.',
        specialties: ['Walk-in Haircut', 'Booking Haircut', 'In-Home Service'],
        rating: 4.8,
        totalReviews: 95,
        isAvailable: true,
        workingHours: { start: '10:00', end: '19:00' },
        workingDays: [1, 2, 3, 4, 5, 6],
      },
      {
        userId: 'barber_003',
        fullName: 'Mark Suyko',
        bio: 'Expert in classic and trendy styles. Passionate about making every client look their best.',
        specialties: ['Walk-in Haircut', 'Booking Haircut', 'In-Home Service'],
        rating: 4.7,
        totalReviews: 74,
        isAvailable: true,
        workingHours: { start: '08:00', end: '17:00' },
        workingDays: [2, 3, 4, 5, 6, 0],
      },
    ];
    for (const b of barbers) {
      await addDoc(collection(db, 'barbers'), { ...b, createdAt: serverTimestamp() });
    }
  }
}
