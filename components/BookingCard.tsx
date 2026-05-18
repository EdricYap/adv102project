/**
 * BookingCard – displays a booking/transaction with vintage styling
 */

import { VintageColors } from '@/constants/theme';
import { Booking, BookingStatus } from '@/services/bookingService';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface Props {
  booking: Booking;
  onPress?: () => void;
}

const STATUS_CONFIG: Record<BookingStatus, { label: string; color: string; bg: string }> = {
  pending:     { label: 'Pending',     color: VintageColors.parchment, bg: '#4A3A1A' },
  confirmed:   { label: 'Confirmed',   color: '#A8D8EA',               bg: '#1A3A4A' },
  in_progress: { label: 'In Progress', color: '#C8E6C9',               bg: '#1A3A1A' },
  completed:   { label: 'Completed',   color: '#A5D6A7',               bg: '#1A3A1A' },
  cancelled:   { label: 'Cancelled',   color: '#EF9A9A',               bg: '#3A1A1A' },
};

export default function BookingCard({ booking, onPress }: Props) {
  const statusCfg = STATUS_CONFIG[booking.status] || STATUS_CONFIG.pending;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.serviceName}>{booking.serviceName}</Text>
          <Text style={styles.barberName}>with {booking.barberName}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: statusCfg.bg }]}>
          <Text style={[styles.statusText, { color: statusCfg.color }]}>{statusCfg.label}</Text>
        </View>
      </View>

      {/* Divider */}
      <View style={styles.divider} />

      {/* Details */}
      <View style={styles.detailsRow}>
        <View style={styles.detailItem}>
          <Text style={styles.detailIcon}>📅</Text>
          <Text style={styles.detailText}>{booking.appointmentDate}</Text>
        </View>
        <View style={styles.detailItem}>
          <Text style={styles.detailIcon}>🕐</Text>
          <Text style={styles.detailText}>{booking.appointmentTime}</Text>
        </View>
        <View style={styles.detailItem}>
          <Text style={styles.detailIcon}>💰</Text>
          <Text style={styles.detailText}>₱{booking.servicePrice}</Text>
        </View>
      </View>

      {/* Payment status */}
      <View style={styles.paymentRow}>
        <Text style={styles.paymentLabel}>Payment: </Text>
        <Text style={[
          styles.paymentStatus,
          booking.paymentStatus === 'paid' ? styles.paid : styles.unpaid
        ]}>
          {booking.paymentStatus.toUpperCase()}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: VintageColors.cardBg,
    borderWidth: 1,
    borderColor: VintageColors.cardBorder,
    borderRadius: 6,
    padding: 16,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  headerLeft: {
    flex: 1,
    marginRight: 8,
  },
  serviceName: {
    fontFamily: 'serif',
    fontSize: 17,
    fontWeight: '700',
    color: VintageColors.gold,
    letterSpacing: 0.5,
  },
  barberName: {
    fontFamily: 'serif',
    fontSize: 13,
    color: VintageColors.textMuted,
    marginTop: 2,
    fontStyle: 'italic',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 3,
  },
  statusText: {
    fontFamily: 'serif',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  divider: {
    height: 1,
    backgroundColor: VintageColors.cardBorder,
    marginVertical: 10,
    opacity: 0.5,
  },
  detailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  detailIcon: {
    fontSize: 13,
  },
  detailText: {
    fontFamily: 'serif',
    fontSize: 13,
    color: VintageColors.textPrimary,
  },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  paymentLabel: {
    fontFamily: 'serif',
    fontSize: 12,
    color: VintageColors.textMuted,
  },
  paymentStatus: {
    fontFamily: 'serif',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  paid: {
    color: VintageColors.success,
  },
  unpaid: {
    color: VintageColors.warning,
  },
});
