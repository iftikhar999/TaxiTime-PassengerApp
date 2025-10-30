export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
};

export const borderRadius = {
  none: 0,
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  xxl: 24,
  xxxl: 32,
  full: 9999,
};

export const shadows = {
  none: {
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  sm: {
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.18,
    shadowRadius: 1,
    elevation: 1,
  },
  md: {
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.23,
    shadowRadius: 2.62,
    elevation: 4,
  },
  lg: {
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
  xl: {
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.37,
    shadowRadius: 7.49,
    elevation: 12,
  },
  xxl: {
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.44,
    shadowRadius: 10.32,
    elevation: 16,
  },
};

export const layout = {
  // Screen padding
  screenPadding: spacing.md,
  screenPaddingHorizontal: spacing.md,
  screenPaddingVertical: spacing.lg,
  
  // Component dimensions
  buttonHeight: 56,
  buttonHeightSmall: 44,
  inputHeight: 56,
  inputHeightSmall: 44,
  tabBarHeight: 80,
  headerHeight: 60,
  
  // Icon sizes
  iconSizeSmall: 16,
  iconSize: 24,
  iconSizeLarge: 32,
  iconSizeXLarge: 48,
  
  // Avatar sizes
  avatarSizeSmall: 32,
  avatarSize: 48,
  avatarSizeLarge: 64,
  avatarSizeXLarge: 96,
  
  // Card dimensions
  cardMinHeight: 120,
  
  // Map dimensions
  mapHeight: 400,
  
  // Bottom sheet
  bottomSheetMinHeight: 200,
  bottomSheetMaxHeight: 600,
};

export const animations = {
  // Durations
  fast: 200,
  normal: 300,
  slow: 500,
  
  // Easing
  easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
  easeOut: 'cubic-bezier(0, 0, 0.2, 1)',
  easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
  
  // Spring configs
  spring: {
    damping: 15,
    stiffness: 150,
  },
  springFast: {
    damping: 20,
    stiffness: 200,
  },
  springSlow: {
    damping: 10,
    stiffness: 100,
  },
};

export default {
  spacing,
  borderRadius,
  shadows,
  layout,
  animations,
};