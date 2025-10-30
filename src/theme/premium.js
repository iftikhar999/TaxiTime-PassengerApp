// Premium design tokens for professional UI
export const premiumColors = {
  // Glass morphism
  glass: 'rgba(255, 255, 255, 0.85)',
  glassDark: 'rgba(26, 26, 26, 0.85)',
  glassBlur: 'rgba(255, 255, 255, 0.7)',
  
  // Gradient combinations
  gradients: {
    primary: ['#000000', '#1A1A1A'],
    accent: ['#00D4AA', '#00B894'],
    success: ['#10B981', '#059669'],
    card: ['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.85)'],
    map: ['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0)'],
  },
};

export const premiumShadows = {
  none: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  xs: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  xl: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 12,
  },
  float: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.2,
    shadowRadius: 32,
    elevation: 16,
  },
};

export const premiumAnimations = {
  timing: {
    instant: 0,
    fast: 150,
    normal: 250,
    slow: 350,
    slower: 500,
  },
  easing: {
    spring: {
      damping: 15,
      mass: 1,
      stiffness: 150,
    },
    inOut: 'ease-in-out',
    out: 'ease-out',
    in: 'ease-in',
  },
};

export const premiumSpacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
  huge: 48,
  massive: 64,
};

export const premiumBorderRadius = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 9999,
};

export const premiumTypography = {
  scale: {
    xs: 10,
    sm: 12,
    base: 14,
    md: 16,
    lg: 18,
    xl: 20,
    xxl: 24,
    xxxl: 28,
    h4: 32,
    h3: 36,
    h2: 42,
    h1: 48,
    display: 56,
  },
  weight: {
    thin: '100',
    extraLight: '200',
    light: '300',
    normal: '400',
    medium: '500',
    semiBold: '600',
    bold: '700',
    extraBold: '800',
    black: '900',
  },
  lineHeight: {
    tight: 1.2,
    snug: 1.3,
    normal: 1.5,
    relaxed: 1.7,
    loose: 2,
  },
};

export default {
  colors: premiumColors,
  shadows: premiumShadows,
  animations: premiumAnimations,
  spacing: premiumSpacing,
  borderRadius: premiumBorderRadius,
  typography: premiumTypography,
};
