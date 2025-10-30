import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  View,
} from 'react-native';
import { colors, typography, spacing, borderRadius, shadows } from '../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';

const Button = ({
  title,
  onPress,
  variant = 'primary',
  size = 'large',
  disabled = false,
  loading = false,
  icon,
  iconPosition = 'left',
  style,
  textStyle,
  ...props
}) => {
  const getButtonStyle = () => {
    const baseStyle = [styles.button];
    
    // Size variants
    if (size === 'small') {
      baseStyle.push(styles.buttonSmall);
    } else if (size === 'medium') {
      baseStyle.push(styles.buttonMedium);
    } else {
      baseStyle.push(styles.buttonLarge);
    }
    
    // Color variants
    if (variant === 'primary') {
      baseStyle.push(styles.buttonPrimary);
    } else if (variant === 'secondary') {
      baseStyle.push(styles.buttonSecondary);
    } else if (variant === 'outline') {
      baseStyle.push(styles.buttonOutline);
    } else if (variant === 'ghost') {
      baseStyle.push(styles.buttonGhost);
    }
    
    // Disabled state
    if (disabled || loading) {
      baseStyle.push(styles.buttonDisabled);
    }
    
    return baseStyle;
  };

  const getTextStyle = () => {
    const baseStyle = [styles.buttonText];
    
    // Size variants
    if (size === 'small') {
      baseStyle.push(styles.buttonTextSmall);
    } else {
      baseStyle.push(styles.buttonTextLarge);
    }
    
    // Color variants
    if (variant === 'primary') {
      baseStyle.push(styles.buttonTextPrimary);
    } else if (variant === 'secondary') {
      baseStyle.push(styles.buttonTextSecondary);
    } else if (variant === 'outline') {
      baseStyle.push(styles.buttonTextOutline);
    } else if (variant === 'ghost') {
      baseStyle.push(styles.buttonTextGhost);
    }
    
    // Disabled state
    if (disabled || loading) {
      baseStyle.push(styles.buttonTextDisabled);
    }
    
    return baseStyle;
  };

  const renderContent = () => {
    if (loading) {
      return (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' ? colors.textInverse : colors.primary}
        />
      );
    }

    const iconSize = size === 'small' ? 16 : 20;
    
    return (
      <View style={styles.buttonContent}>
        {icon && iconPosition === 'left' && (
          <Icon
            name={icon}
            size={iconSize}
            color={variant === 'primary' ? colors.textInverse : colors.primary}
            style={[styles.buttonIcon, { marginRight: spacing.sm }]}
          />
        )}
        <Text style={[getTextStyle(), textStyle]}>{title}</Text>
        {icon && iconPosition === 'right' && (
          <Icon
            name={icon}
            size={iconSize}
            color={variant === 'primary' ? colors.textInverse : colors.primary}
            style={[styles.buttonIcon, { marginLeft: spacing.sm }]}
          />
        )}
      </View>
    );
  };

  return (
    <TouchableOpacity
      style={[getButtonStyle(), style]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      {...props}
    >
      {renderContent()}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.lg,
    ...shadows.sm,
  },
  buttonSmall: {
    height: 44,
    paddingHorizontal: spacing.md,
  },
  buttonMedium: {
    height: 50,
    paddingHorizontal: spacing.lg,
  },
  buttonLarge: {
    height: 56,
    paddingHorizontal: spacing.lg,
  },
  buttonPrimary: {
    backgroundColor: colors.primary,
  },
  buttonSecondary: {
    backgroundColor: colors.secondary,
  },
  buttonOutline: {
    backgroundColor: colors.transparent,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  buttonGhost: {
    backgroundColor: colors.transparent,
  },
  buttonDisabled: {
    backgroundColor: colors.borderLight,
    opacity: 0.6,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonIcon: {
    // Icon styles handled in render method
  },
  buttonText: {
    textAlign: 'center',
  },
  buttonTextSmall: {
    ...typography.buttonSmall,
  },
  buttonTextLarge: {
    ...typography.button,
  },
  buttonTextPrimary: {
    color: colors.textInverse,
  },
  buttonTextSecondary: {
    color: colors.textInverse,
  },
  buttonTextOutline: {
    color: colors.primary,
  },
  buttonTextGhost: {
    color: colors.primary,
  },
  buttonTextDisabled: {
    color: colors.textLight,
  },
});

export default Button;