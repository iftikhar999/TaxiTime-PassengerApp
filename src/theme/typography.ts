import {Platform} from 'react-native';

const fontFamily = Platform.select({
  ios: 'System',
  android: 'Roboto',
});

export const Typography = {
  displayLarge: {fontSize: 44, fontWeight: '700' as const, lineHeight: 52, fontFamily},
  displayMedium: {fontSize: 36, fontWeight: '700' as const, lineHeight: 44, fontFamily},
  displaySmall: {fontSize: 28, fontWeight: '700' as const, lineHeight: 36, fontFamily},
  headlineLarge: {fontSize: 24, fontWeight: '700' as const, lineHeight: 32, fontFamily},
  headlineMedium: {fontSize: 20, fontWeight: '600' as const, lineHeight: 28, fontFamily},
  headlineSmall: {fontSize: 18, fontWeight: '600' as const, lineHeight: 24, fontFamily},
  titleLarge: {fontSize: 18, fontWeight: '600' as const, lineHeight: 24, fontFamily},
  titleMedium: {fontSize: 16, fontWeight: '600' as const, lineHeight: 22, fontFamily},
  titleSmall: {fontSize: 14, fontWeight: '600' as const, lineHeight: 20, fontFamily},
  bodyLarge: {fontSize: 16, fontWeight: '400' as const, lineHeight: 24, fontFamily},
  bodyMedium: {fontSize: 14, fontWeight: '400' as const, lineHeight: 20, fontFamily},
  bodySmall: {fontSize: 12, fontWeight: '400' as const, lineHeight: 16, fontFamily},
  labelLarge: {fontSize: 14, fontWeight: '600' as const, lineHeight: 20, fontFamily},
  labelMedium: {fontSize: 12, fontWeight: '600' as const, lineHeight: 16, fontFamily},
  labelSmall: {fontSize: 11, fontWeight: '500' as const, lineHeight: 14, fontFamily},
};
