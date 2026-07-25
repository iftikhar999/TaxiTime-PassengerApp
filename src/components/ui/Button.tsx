import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
} from 'react-native';
import {Colors, Typography, BorderRadius, Spacing} from '../../theme';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  style,
  textStyle,
  fullWidth = true,
}) => {
  const containerStyle = [
    styles.base,
    styles[variant],
    fullWidth && styles.fullWidth,
    disabled && styles.disabled,
    style,
  ];

  const labelStyle = [
    styles.label,
    variant === 'outline' || variant === 'ghost'
      ? styles.labelOutline
      : styles.labelFilled,
    variant === 'danger' && styles.labelFilled,
    textStyle,
  ];

  return (
    <TouchableOpacity
      style={containerStyle}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}>
      {loading ? (
        <ActivityIndicator
          color={variant === 'outline' || variant === 'ghost' ? Colors.dark.primary : '#FFF'}
          size="small"
        />
      ) : (
        <Text style={labelStyle}>{title}</Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    paddingVertical: Spacing.md + 2,
    paddingHorizontal: Spacing.xxl,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  fullWidth: {width: '100%'},
  primary: {backgroundColor: Colors.dark.primary},
  secondary: {backgroundColor: Colors.dark.surfaceElevated},
  outline: {backgroundColor: 'transparent', borderWidth: 1.5, borderColor: Colors.dark.primary},
  ghost: {backgroundColor: 'transparent'},
  danger: {backgroundColor: Colors.dark.error},
  disabled: {opacity: 0.5},
  label: {...Typography.labelLarge},
  labelFilled: {color: '#FFFFFF'},
  labelOutline: {color: Colors.dark.primary},
});
