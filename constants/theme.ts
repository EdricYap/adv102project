// App colors – SmootheFade Away

// Main palette used across all screens
export const Colors = {
  // legacy light/dark shape (needed by old components like collapsible, themed-text, etc.)
  light: {
    text: '#11181C',
    background: '#fff',
    tint: '#0a7ea4',
    icon: '#687076',
    tabIconDefault: '#687076',
    tabIconSelected: '#0a7ea4',
  },
  dark: {
    text: '#ECEDEE',
    background: '#151718',
    tint: '#fff',
    icon: '#9BA1A6',
    tabIconDefault: '#9BA1A6',
    tabIconSelected: '#fff',
  },

  // App-specific colors
  primary: '#1a1a2e',
  accent: '#e94560',
  gold: '#f5a623',
  white: '#ffffff',
  background: '#0f0f0f',
  cardBg: '#1e1e1e',
  border: '#2a2a2a',
  success: '#4caf50',
  warning: '#ff9800',
  error: '#f44336',
  text: '#ffffff',
  textSecondary: '#aaaaaa',
};

// VintageColors alias – keeps bookingService & other imports happy
export const VintageColors = {
  cream: '#F5ECD7',
  parchment: '#EDD9A3',
  warmWhite: '#FAF6EE',
  burgundy: '#6B1A2A',
  deepRed: '#8B2635',
  gold: '#f5a623',
  brass: '#B8860B',
  darkGold: '#9A7B2F',
  charcoal: '#2C2C2C',
  darkBrown: '#3D2B1F',
  mediumBrown: '#6B4C3B',
  lightBrown: '#A0785A',
  background: '#0f0f0f',
  cardBg: '#1e1e1e',
  cardBorder: '#2a2a2a',
  inputBg: '#2a2a2a',
  textPrimary: '#ffffff',
  textSecondary: '#f5a623',
  textMuted: '#888888',
  textDark: '#1a1a1a',
  success: '#4caf50',
  warning: '#ff9800',
  error: '#f44336',
  pending: '#ff9800',
  completed: '#4caf50',
  cancelled: '#f44336',
  confirmed: '#2196f3',
};

export const Fonts = {
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
};
