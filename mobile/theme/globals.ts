export const HEIGHT = 48;
export const FONT_SIZE = 17;
export const BORDER_RADIUS = 26;
export const CORNERS = 999;

/** 8-point spacing scale. Prefer these over raw numbers in screens. */
export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

/** Compact type scale (max ~6 steps + weights). Maps to BNA Text variants where possible. */
export const TYPE = {
  micro: 11,
  caption: 12,
  small: 13,
  bodySm: 14,
  body: 17,
  subtitle: 19,
  title: 24,
  heading: 28,
  display: 34,
} as const;

export const FONT_WEIGHT = {
  regular: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
};

/** Corner radius scale. Interactive pills use CORNERS / BORDER_RADIUS. */
export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  pill: CORNERS,
} as const;

/**
 * Elevation presets. Always pair with a themed shadowColor (foreground or primary),
 * never pure black on brand-colored surfaces.
 */
export const ELEVATION = {
  none: { elevation: 0, shadowOpacity: 0 },
  low: {
    elevation: 2,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
  },
  medium: {
    elevation: 4,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  high: {
    elevation: 8,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
  },
} as const;

/** Brand gradient stops (saffron). Use with expo-linear-gradient. */
export const GRADIENTS = {
  brand: ['#FF6B00', '#FF8C33', '#FFB366'] as const,
  brandDeep: ['#E65C00', '#FF6B00'] as const,
  hero: ['#FF6B00', '#FF8C33'] as const,
} as const;

/** Minimum touch target (iOS 44 / Android 48 → use 44 as floor). */
export const TOUCH_TARGET = 44;
