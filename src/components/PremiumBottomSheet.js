import React, { useRef, useEffect } from 'react';
import PropTypes from 'prop-types';
import {
  View,
  StyleSheet,
  Animated,
  Dimensions,
  PanResponder,
  Platform,
} from 'react-native';
import { BlurView } from '@react-native-community/blur';
import { colors } from '../theme';
import { premiumBorderRadius, premiumShadows, premiumSpacing } from '../theme/premium';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const MIN_HEIGHT = 200;

/**
 * Premium bottom sheet with glassmorphism effect and drag gesture
 */
const PremiumBottomSheet = ({
  children,
  initialHeight = SCREEN_HEIGHT * 0.6,
  maxHeight = SCREEN_HEIGHT * 0.9,
  minHeight = MIN_HEIGHT,
  onHeightChange,
  blur = true,
}) => {
  const translateY = useRef(new Animated.Value(0)).current;
  const lastGestureDy = useRef(0);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        // Only respond to vertical swipes
        return Math.abs(gestureState.dy) > Math.abs(gestureState.dx);
      },
      onPanResponderGrant: () => {
        translateY.setOffset(lastGestureDy.current);
      },
      onPanResponderMove: (_, gestureState) => {
        translateY.setValue(gestureState.dy);
      },
      onPanResponderRelease: (_, gestureState) => {
        translateY.flattenOffset();
        lastGestureDy.current += gestureState.dy;

        // Snap to positions
        const targetHeight = initialHeight + lastGestureDy.current;
        
        if (targetHeight > maxHeight) {
          // Snap to max height
          snapTo(-maxHeight + initialHeight);
        } else if (targetHeight < minHeight) {
          // Snap to min height
          snapTo(minHeight - initialHeight);
        } else {
          // Snap back to current position
          Animated.spring(translateY, {
            toValue: lastGestureDy.current,
            useNativeDriver: true,
            friction: 8,
            tension: 40,
          }).start();
        }

        if (onHeightChange) {
          onHeightChange(Math.max(minHeight, Math.min(maxHeight, targetHeight)));
        }
      },
    })
  ).current;

  const snapTo = (position) => {
    Animated.spring(translateY, {
      toValue: position,
      useNativeDriver: true,
      friction: 8,
      tension: 40,
    }).start(() => {
      lastGestureDy.current = position;
    });
  };

  const containerStyle = [
    styles.container,
    {
      height: initialHeight,
      transform: [{ translateY }],
    },
  ];

  if (Platform.OS === 'ios' && blur) {
    return (
      <Animated.View style={containerStyle}>
        <BlurView
          style={styles.blur}
          blurType="light"
          blurAmount={20}
          reducedTransparencyFallbackColor={colors.surface}
        >
          <View {...panResponder.panHandlers} style={styles.handleContainer}>
            <View style={styles.handle} />
          </View>
          <View style={styles.content}>{children}</View>
        </BlurView>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[containerStyle, styles.noBlur]}>
      <View {...panResponder.panHandlers} style={styles.handleContainer}>
        <View style={styles.handle} />
      </View>
      <View style={styles.content}>{children}</View>
    </Animated.View>
  );
};

PremiumBottomSheet.propTypes = {
  children: PropTypes.node.isRequired,
  initialHeight: PropTypes.number,
  maxHeight: PropTypes.number,
  minHeight: PropTypes.number,
  onHeightChange: PropTypes.func,
  blur: PropTypes.bool,
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: premiumBorderRadius.xxl,
    borderTopRightRadius: premiumBorderRadius.xxl,
    overflow: 'hidden',
    ...premiumShadows.float,
  },
  blur: {
    flex: 1,
  },
  noBlur: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  handleContainer: {
    paddingVertical: premiumSpacing.md,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: premiumBorderRadius.full,
    backgroundColor: colors.textLight,
  },
  content: {
    flex: 1,
    padding: premiumSpacing.base,
  },
});

export default PremiumBottomSheet;
