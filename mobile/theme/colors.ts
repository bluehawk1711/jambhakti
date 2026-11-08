/**
 * Light palette — rebased on the web design tokens (web/app/globals.css):
 * warm paper background, white cards, deep saffron primary so white
 * foreground text passes WCAG AA (5.2:1 vs the old #FF6B00 at 2.9:1), and
 * warm hairline borders. Dark keeps the pure-black mockup language.
 */
const lightColors = {
  // Base colors — web paper (#F7F4EE) + ink (#2E1E0C)
  background: '#F7F4EE',
  foreground: '#2E1E0C',

  // Card colors — white cards on paper (iOS grouped-list contrast)
  card: '#FFFFFF',
  cardForeground: '#2E1E0C',

  // Popover colors
  popover: '#FFFFFF',
  popoverForeground: '#2E1E0C',

  // Primary colors — deep saffron (#C2410C): AA-safe under white text
  primary: '#C2410C',
  primaryForeground: '#FFFFFF',

  // Secondary colors — warm neutral, matches paper
  secondary: '#EFEADF',
  secondaryForeground: '#2E1E0C',

  // Muted colors
  muted: '#78788033',
  mutedForeground: '#6B6B72',

  // Accent colors — rich saffron for highlights/non-text fills
  accent: '#E85D04',
  accentForeground: '#FFFFFF',

  // Destructive colors
  destructive: '#ef4444',
  destructiveForeground: '#FFFFFF',

  // Border and input — warm hairlines (web border-light equivalent)
  border: '#E3DACC',
  input: '#E3DACC',
  ring: '#C2410C',

  // Text colors
  text: '#2E1E0C',
  textMuted: '#6B6B72',

  // Legacy support for existing components
  tint: '#C2410C',
  icon: '#6B6B72',
  tabIconDefault: '#6B6B72',
  tabIconSelected: '#C2410C',

  // Default buttons, links, Send button, selected tabs
  blue: '#007AFF',

  // Success states, FaceTime buttons, completed tasks
  green: '#34C759',

  // Delete buttons, error states, critical alerts
  red: '#FF3B30',

  // VoiceOver highlights, warning states
  orange: '#FF9500',

  // Notes app accent, Reminders highlights
  yellow: '#FFCC00',

  // Pink accent color for various UI elements
  pink: '#FF2D92',

  // Purple accent for creative apps and features
  purple: '#AF52DE',

  // Teal accent for communication features
  teal: '#5AC8FA',

  // Indigo accent for system features
  indigo: '#5856D6',

  // Semantic states
  success: '#22c55e',
  successForeground: '#ffffff',
  warning: '#f59e0b',
  warningForeground: '#ffffff',
  info: '#3b82f6',
  infoForeground: '#ffffff',
  error: '#ef4444',
  errorForeground: '#ffffff',

  // Scrim behind modals / sheets / context menus
  overlay: 'rgba(0,0,0,0.5)',
};

const darkColors = {
  // Base colors — pure black, per the mockup design language
  background: '#000000',
  foreground: '#FFFFFF',

  // Card colors
  card: '#1A1A1A',
  cardForeground: '#FFFFFF',

  // Popover colors
  popover: '#1A1A1A',
  popoverForeground: '#FFFFFF',

  // Primary colors - Saffron/Orange theme.
  // Ink on saffron: #FF6B00 against white is only ~2.9:1 (fails WCAG AA for
  // text), while near-black ink clears ~7:1 and keeps the brand color intact.
  primary: '#FF6B00',
  primaryForeground: '#1A1206',

  // Secondary colors
  secondary: '#1A1A1A',
  secondaryForeground: '#FFFFFF',

  // Muted colors
  muted: '#78788033',
  mutedForeground: '#A0A0A0',

  // Accent colors
  accent: '#FF8C33',
  accentForeground: '#FFFFFF',

  // Destructive colors
  destructive: '#dc2626',
  destructiveForeground: '#FFFFFF',

  // Border and input
  border: '#2A2A2A',
  input: '#1A1A1A',
  ring: '#FF6B00',

  // Text colors
  text: '#FFFFFF',
  textMuted: '#A0A0A0',

  // Legacy support for existing components
  tint: '#FF6B00',
  icon: '#A0A0A0',
  tabIconDefault: '#A0A0A0',
  tabIconSelected: '#FF6B00',

  // Default buttons, links, Send button, selected tabs
  blue: '#0A84FF',

  // Success states, FaceTime buttons, completed tasks
  green: '#30D158',

  // Delete buttons, error states, critical alerts
  red: '#FF453A',

  // VoiceOver highlights, warning states
  orange: '#FF9F0A',

  // Notes app accent, Reminders highlights
  yellow: '#FFD60A',

  // Pink accent color for various UI elements
  pink: '#FF375F',

  // Purple accent for creative apps and features
  purple: '#BF5AF2',

  // Teal accent for communication features
  teal: '#64D2FF',

  // Indigo accent for system features
  indigo: '#5E5CE6',

  // Semantic states
  success: '#16a34a',
  successForeground: '#ffffff',
  warning: '#d97706',
  warningForeground: '#ffffff',
  info: '#2563eb',
  infoForeground: '#ffffff',
  error: '#dc2626',
  errorForeground: '#ffffff',

  // Scrim behind modals / sheets / context menus
  overlay: 'rgba(0,0,0,0.5)',
};

export const Colors = {
  light: lightColors,
  dark: darkColors,
};

export { darkColors, lightColors };

export type ColorKeys = keyof typeof lightColors;

export const withOpacity = (color: string, opacity: number) => {
  if (color.startsWith('rgba')) {
    return color;
  }

  if (color.startsWith('#')) {
    const hex = color.replace('#', '');
    const r = parseInt(hex.substr(0, 2), 16);
    const g = parseInt(hex.substr(2, 2), 16);
    const b = parseInt(hex.substr(4, 2), 16);
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
  }

  return color;
};
