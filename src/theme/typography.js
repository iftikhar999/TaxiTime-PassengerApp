import { Platform } from 'react-native';

export const fonts = {
  // Font families
  regular: Platform.OS === 'ios' ? 'SF Pro Display' : 'Roboto-Regular',
  medium: Platform.OS === 'ios' ? 'SF Pro Display' : 'Roboto-Medium',
  semiBold: Platform.OS === 'ios' ? 'SF Pro Display' : 'Roboto-Medium',
  bold: Platform.OS === 'ios' ? 'SF Pro Display' : 'Roboto-Bold',
  
  // Font weights
  weights: {
    regular: '400',
    medium: '500',
    semiBold: '600',
    bold: '700',
  },
};

export const typography = {
  // Headings
  h1: {
    fontFamily: fonts.bold,
    fontWeight: fonts.weights.bold,
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: -0.5,
  },
  h2: {
    fontFamily: fonts.bold,
    fontWeight: fonts.weights.bold,
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: -0.3,
  },
  h3: {
    fontFamily: fonts.semiBold,
    fontWeight: fonts.weights.semiBold,
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: -0.2,
  },
  h4: {
    fontFamily: fonts.semiBold,
    fontWeight: fonts.weights.semiBold,
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0,
  },
  h5: {
    fontFamily: fonts.semiBold,
    fontWeight: fonts.weights.semiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: 0,
  },
  h6: {
    fontFamily: fonts.semiBold,
    fontWeight: fonts.weights.semiBold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0,
  },
  
  // Body text
  body: {
    fontFamily: fonts.regular,
    fontWeight: fonts.weights.regular,
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0,
  },
  bodyMedium: {
    fontFamily: fonts.medium,
    fontWeight: fonts.weights.medium,
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0,
  },
  bodySmall: {
    fontFamily: fonts.regular,
    fontWeight: fonts.weights.regular,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0,
  },
  bodySmallMedium: {
    fontFamily: fonts.medium,
    fontWeight: fonts.weights.medium,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0,
  },
  
  // Captions
  caption: {
    fontFamily: fonts.regular,
    fontWeight: fonts.weights.regular,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
  },
  captionMedium: {
    fontFamily: fonts.medium,
    fontWeight: fonts.weights.medium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
  },
  
  // Button text
  button: {
    fontFamily: fonts.semiBold,
    fontWeight: fonts.weights.semiBold,
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.1,
  },
  buttonSmall: {
    fontFamily: fonts.semiBold,
    fontWeight: fonts.weights.semiBold,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.1,
  },
  
  // Labels
  label: {
    fontFamily: fonts.medium,
    fontWeight: fonts.weights.medium,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0,
  },
  labelSmall: {
    fontFamily: fonts.medium,
    fontWeight: fonts.weights.medium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
  },
};

export default typography;