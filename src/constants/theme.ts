import { Platform } from 'react-native';

export const VillageTheme = {
  colors: {
    primary: '#1E6F3D', // Lush Banyan Green
    primaryLight: '#E8F5E9',
    primaryDark: '#144A29',
    accent: '#D95D1E', // Terracotta Clay
    accentLight: '#FBE9E0',
    background: '#F6F8F5',
    surface: '#FFFFFF',
    surfaceSubtle: '#F0F4EF',
    border: '#E2E8F0',
    borderLight: '#EDF2F7',
    textPrimary: '#1A202C',
    textSecondary: '#4A5568',
    textMuted: '#718096',
    white: '#FFFFFF',
    
    // Category Colors
    announcement: {
      primary: '#DC2626',
      bg: '#FEF2F2',
      border: '#FECACA',
      text: '#991B1B',
    },
    news: {
      primary: '#0284C7',
      bg: '#F0F9FF',
      border: '#BAE6FD',
      text: '#075985',
    },
    issues: {
      primary: '#EA580C',
      bg: '#FFF7ED',
      border: '#FED7AA',
      text: '#9A3412',
    },
    festivals: {
      primary: '#9333EA',
      bg: '#FAF5FF',
      border: '#E9D5FF',
      text: '#6B21A8',
    },

    // Role Badges
    adminBadge: {
      bg: '#FEF3C7',
      text: '#92400E',
      border: '#FDE68A',
    },
    userBadge: {
      bg: '#E0F2FE',
      text: '#0369A1',
      border: '#BAE6FD',
    },

    // Issue Statuses
    statusOpen: '#EF4444',
    statusInProgress: '#F59E0B',
    statusResolved: '#10B981',

    // Post Types
    importantPost: {
      primary: '#B45309',
      bg: '#FFFDF5',
      border: '#F59E0B',
      bannerBg: '#FEF3C7',
      text: '#92400E',
    },
    pollPost: {
      primary: '#4F46E5',
      bg: '#F5F3FF',
      border: '#C7D2FE',
      barBg: '#EEF2FF',
      barFill: '#818CF8',
      text: '#3730A3',
    },
  },
  borderRadius: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    full: 9999,
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    huge: 32,
  },
};

// Keep existing theme tokens for backward compatibility
export const Colors = {
  light: {
    text: VillageTheme.colors.textPrimary,
    background: VillageTheme.colors.background,
    backgroundElement: VillageTheme.colors.surfaceSubtle,
    backgroundSelected: VillageTheme.colors.primaryLight,
    textSecondary: VillageTheme.colors.textSecondary,
  },
  dark: {
    text: '#ffffff',
    background: '#121212',
    backgroundElement: '#1E1E1E',
    backgroundSelected: '#2C3E2D',
    textSecondary: '#A0AEC0',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 64, android: 72 }) ?? 64;
export const MaxContentWidth = 800;

