/**
 * VintageButton – styled button with vintage barbershop aesthetic
 */

import { VintageColors } from '@/constants/theme';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, ViewStyle } from 'react-native';

interface Props {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  fullWidth?: boolean;
}

export default function VintageButton({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
  fullWidth = true,
}: Props) {
  const isDisabled = disabled || loading;

  return (
    <TouchableOpacity
      style={[
        styles.base,
        styles[variant],
        fullWidth && styles.fullWidth,
        isDisabled && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.75}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'ghost' ? VintageColors.gold : VintageColors.cream} size="small" />
      ) : (
        <Text style={[styles.text, styles[`${variant}Text`]]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  fullWidth: {
    width: '100%',
  },
  primary: {
    backgroundColor: VintageColors.burgundy,
    borderColor: VintageColors.gold,
  },
  secondary: {
    backgroundColor: VintageColors.darkBrown,
    borderColor: VintageColors.gold,
  },
  danger: {
    backgroundColor: '#4A1010',
    borderColor: VintageColors.deepRed,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: VintageColors.gold,
  },
  disabled: {
    opacity: 0.45,
  },
  text: {
    fontFamily: 'serif',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  primaryText: { color: VintageColors.cream },
  secondaryText: { color: VintageColors.parchment },
  dangerText: { color: VintageColors.cream },
  ghostText: { color: VintageColors.gold },
});
