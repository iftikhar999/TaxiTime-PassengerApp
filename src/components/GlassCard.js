import React from 'react';
import PropTypes from 'prop-types';
import { View, StyleSheet, Platform } from 'react-native';
import { BlurView } from '@react-native-community/blur';
import { colors } from '../theme';
import { premiumShadows, premiumBorderRadius, premiumSpacing } from '../theme/premium';

/**
 * Premium glass morphism card component
 * Provides a frosted glass effect with proper shadows and elevation
 */
const GlassCard = ({ 
  children, 
  style, 
  blur = true,
  intensity = 85,
  elevation = 'md',
  borderRadius = 'lg',
  padding = 'base',
  ...props 
}) => {
  const cardStyle = [
    styles.container,
    premiumShadows[elevation],
    {
      borderRadius: premiumBorderRadius[borderRadius],
      padding: premiumSpacing[padding],
    },
    style,
  ];

  if (Platform.OS === 'ios' && blur) {
    return (
      <BlurView
        style={cardStyle}
        blurType="light"
        blurAmount={10}
        reducedTransparencyFallbackColor={colors.surface}
        {...props}
      >
        {children}
      </BlurView>
    );
  }

  return (
    <View
      style={[
        cardStyle,
        {
          backgroundColor: `rgba(255, 255, 255, ${intensity / 100})`,
        },
      ]}
      {...props}
    >
      {children}
    </View>
  );
};

GlassCard.propTypes = {
  children: PropTypes.node,
  style: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
  blur: PropTypes.bool,
  intensity: PropTypes.number,
  elevation: PropTypes.oneOf(['none', 'xs', 'sm', 'md', 'lg', 'xl', 'float']),
  borderRadius: PropTypes.oneOf(['none', 'xs', 'sm', 'md', 'lg', 'xl', 'xxl', 'full']),
  padding: PropTypes.oneOf(['xxs', 'xs', 'sm', 'md', 'base', 'lg', 'xl', 'xxl']),
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    overflow: 'hidden',
  },
});

export default GlassCard;
