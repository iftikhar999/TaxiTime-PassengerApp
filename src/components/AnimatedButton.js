import React, { useCallback } from 'react';
import PropTypes from 'prop-types';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  View,
} from 'react-native';
import * as Animatable from 'react-native-animatable';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { colors } from '../theme';
import { premiumSpacing, premiumBorderRadius, premiumTypography, premiumShadows } from '../theme/premium';

/**
 * Premium animated button with loading states and haptic feedback
 */
const AnimatedButton = ({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconPosition = 'left',
  loading = false,
  disabled = false,
  fullWidth = false,
  style,
  textStyle,
  ...props
}) => {
  const handlePress = useCallback(() => {
    if (!loading && !disabled && onPress) {
      onPress();
    }
  }, [loading, disabled, onPress]);

  const getVariantStyles = () => {
    switch (variant) {
      case 'primary':
        return {
          container: [styles.container, styles.primaryContainer],
          text: styles.primaryText,
        };
      case 'secondary':
        return {
          container: [styles.container, styles.secondaryContainer],
          text: styles.secondaryText,
        };
      case 'outline':
        return {
          container: [styles.container, styles.outlineContainer],
          text: styles.outlineText,
        };
      case 'ghost':
        return {
          container: [styles.container, styles.ghostContainer],
          text: styles.ghostText,
        };
      case 'danger':
        return {
          container: [styles.container, styles.dangerContainer],
          text: styles.dangerText,
        };
      default:
        return {
          container: [styles.container, styles.primaryContainer],
          text: styles.primaryText,
        };
    }
  };

  const getSizeStyles = () => {
    switch (size) {
      case 'sm':
        return {
          container: styles.smContainer,
          text: styles.smText,
          icon: 18,
        };
      case 'md':
        return {
          container: styles.mdContainer,
          text: styles.mdText,
          icon: 20,
        };
      case 'lg':
        return {
          container: styles.lgContainer,
          text: styles.lgText,
          icon: 24,
        };
      default:
        return {
          container: styles.mdContainer,
          text: styles.mdText,
          icon: 20,
        };
    }
  };

  const variantStyles = getVariantStyles();
  const sizeStyles = getSizeStyles();

  const containerStyle = [
    variantStyles.container,
    sizeStyles.container,
    fullWidth && styles.fullWidth,
    (disabled || loading) && styles.disabled,
    style,
  ];

  const contentTextStyle = [
    variantStyles.text,
    sizeStyles.text,
    textStyle,
  ];

  return (
    <Animatable.View animation="fadeIn" duration={300}>
      <TouchableOpacity
        style={containerStyle}
        onPress={handlePress}
        activeOpacity={0.7}
        disabled={disabled || loading}
        {...props}
      >
        {loading ? (
          <ActivityIndicator 
            color={variant === 'primary' || variant === 'danger' ? colors.surface : colors.primary} 
            size="small"
          />
        ) : (
          <View style={styles.content}>
            {icon && iconPosition === 'left' && (
              <Icon
                name={icon}
                size={sizeStyles.icon}
                color={variantStyles.text.color}
                style={styles.iconLeft}
              />
            )}
            <Text style={contentTextStyle}>{title}</Text>
            {icon && iconPosition === 'right' && (
              <Icon
                name={icon}
                size={sizeStyles.icon}
                color={variantStyles.text.color}
                style={styles.iconRight}
              />
            )}
          </View>
        )}
      </TouchableOpacity>
    </Animatable.View>
  );
};

AnimatedButton.propTypes = {
  title: PropTypes.string.isRequired,
  onPress: PropTypes.func,
  variant: PropTypes.oneOf(['primary', 'secondary', 'outline', 'ghost', 'danger']),
  size: PropTypes.oneOf(['sm', 'md', 'lg']),
  icon: PropTypes.string,
  iconPosition: PropTypes.oneOf(['left', 'right']),
  loading: PropTypes.bool,
  disabled: PropTypes.bool,
  fullWidth: PropTypes.bool,
  style: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
  textStyle: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
};

const styles = StyleSheet.create({
  container: {
    borderRadius: premiumBorderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  // Variant styles
  primaryContainer: {
    backgroundColor: colors.primary,
    ...premiumShadows.md,
  },
  primaryText: {
    color: colors.textInverse,
    fontWeight: premiumTypography.weight.semiBold,
  },
  
  secondaryContainer: {
    backgroundColor: colors.secondary,
    ...premiumShadows.sm,
  },
  secondaryText: {
    color: colors.text,
    fontWeight: premiumTypography.weight.semiBold,
  },
  
  outlineContainer: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: colors.primary,
  },
  outlineText: {
    color: colors.primary,
    fontWeight: premiumTypography.weight.semiBold,
  },
  
  ghostContainer: {
    backgroundColor: 'transparent',
  },
  ghostText: {
    color: colors.primary,
    fontWeight: premiumTypography.weight.medium,
  },
  
  dangerContainer: {
    backgroundColor: colors.error,
    ...premiumShadows.md,
  },
  dangerText: {
    color: colors.textInverse,
    fontWeight: premiumTypography.weight.semiBold,
  },
  
  // Size styles
  smContainer: {
    paddingHorizontal: premiumSpacing.md,
    paddingVertical: premiumSpacing.sm,
    minHeight: 36,
  },
  smText: {
    fontSize: premiumTypography.scale.sm,
  },
  
  mdContainer: {
    paddingHorizontal: premiumSpacing.lg,
    paddingVertical: premiumSpacing.md,
    minHeight: 48,
  },
  mdText: {
    fontSize: premiumTypography.scale.base,
  },
  
  lgContainer: {
    paddingHorizontal: premiumSpacing.xl,
    paddingVertical: premiumSpacing.base,
    minHeight: 56,
  },
  lgText: {
    fontSize: premiumTypography.scale.lg,
  },
  
  // State styles
  disabled: {
    opacity: 0.5,
  },
  fullWidth: {
    width: '100%',
  },
  
  // Icon styles
  iconLeft: {
    marginRight: premiumSpacing.sm,
  },
  iconRight: {
    marginLeft: premiumSpacing.sm,
  },
});

export default AnimatedButton;
