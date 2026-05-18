/**
 * VintageHeader – decorative barbershop header with ornamental styling
 */

import { VintageColors } from '@/constants/theme';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface Props {
  title: string;
  subtitle?: string;
  showPole?: boolean;
}

export default function VintageHeader({ title, subtitle, showPole = false }: Props) {
  return (
    <View style={styles.container}>
      {/* Top ornament */}
      <View style={styles.ornamentRow}>
        <View style={styles.ornamentLine} />
        <Text style={styles.ornamentSymbol}>✦</Text>
        <View style={styles.ornamentLine} />
      </View>

      {showPole && (
        <View style={styles.poleContainer}>
          {[...Array(6)].map((_, i) => (
            <View
              key={i}
              style={[
                styles.poleStripe,
                { backgroundColor: i % 3 === 0 ? VintageColors.burgundy : i % 3 === 1 ? '#FFFFFF' : VintageColors.gold },
              ]}
            />
          ))}
        </View>
      )}

      <Text style={styles.title}>{title}</Text>
      {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}

      {/* Bottom ornament */}
      <View style={styles.ornamentRow}>
        <View style={styles.ornamentLine} />
        <Text style={styles.ornamentSymbol}>✦</Text>
        <View style={styles.ornamentLine} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  ornamentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginVertical: 4,
  },
  ornamentLine: {
    flex: 1,
    height: 1,
    backgroundColor: VintageColors.gold,
    opacity: 0.6,
  },
  ornamentSymbol: {
    color: VintageColors.gold,
    fontSize: 12,
    marginHorizontal: 8,
  },
  poleContainer: {
    flexDirection: 'row',
    width: 24,
    height: 60,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: VintageColors.gold,
  },
  poleStripe: {
    flex: 1,
  },
  title: {
    fontFamily: 'serif',
    fontSize: 28,
    fontWeight: '700',
    color: VintageColors.gold,
    textAlign: 'center',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginVertical: 4,
    textShadowColor: VintageColors.burgundy,
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  subtitle: {
    fontFamily: 'serif',
    fontSize: 13,
    color: VintageColors.parchment,
    textAlign: 'center',
    letterSpacing: 3,
    textTransform: 'uppercase',
    opacity: 0.8,
    marginBottom: 4,
  },
});
