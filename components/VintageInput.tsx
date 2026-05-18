/**
 * VintageInput – styled text input with vintage barbershop aesthetic
 */

import { VintageColors } from '@/constants/theme';
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, TouchableOpacity, View } from 'react-native';

interface Props extends TextInputProps {
  label?: string;
  error?: string;
  isPassword?: boolean;
  icon?: string;
}

export default function VintageInput({ label, error, isPassword, icon, style, ...props }: Props) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <View style={styles.container}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={[styles.inputWrapper, error ? styles.inputError : null]}>
        {icon && <Text style={styles.icon}>{icon}</Text>}
        <TextInput
          style={[styles.input, style]}
          placeholderTextColor={VintageColors.textMuted}
          secureTextEntry={isPassword && !showPassword}
          {...props}
        />
        {isPassword && (
          <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
            <Text style={styles.eyeIcon}>{showPassword ? '🙈' : '👁'}</Text>
          </TouchableOpacity>
        )}
      </View>
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    fontFamily: 'serif',
    fontSize: 12,
    color: VintageColors.gold,
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: VintageColors.inputBg,
    borderWidth: 1,
    borderColor: VintageColors.cardBorder,
    borderRadius: 4,
    paddingHorizontal: 12,
  },
  inputError: {
    borderColor: VintageColors.deepRed,
  },
  icon: {
    fontSize: 16,
    marginRight: 8,
  },
  input: {
    flex: 1,
    paddingVertical: 13,
    color: VintageColors.textPrimary,
    fontFamily: 'serif',
    fontSize: 15,
  },
  eyeBtn: {
    padding: 4,
  },
  eyeIcon: {
    fontSize: 16,
  },
  errorText: {
    color: VintageColors.deepRed,
    fontSize: 12,
    marginTop: 4,
    fontFamily: 'serif',
  },
});
