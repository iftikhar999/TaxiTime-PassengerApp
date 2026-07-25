/**
 * MapPin — Uber-style flat round marker.
 *
 * No teardrop, no tail, no oversized SVG. Just a small colored ring with a
 * white inner band and a colored center dot — the same visual endpoint
 * markers Uber / Lyft use on their route maps.
 *
 * Anatomy (bottom → top, all layers centered on the exact same point):
 *   • Soft pulsing ring (attention magnet, animated)
 *   • Round chip: outer color ring → white band → colored center dot
 *
 * Props driven by the parent:
 *   pulse:   Animated.Value 0..1 — parent loops it
 *   lift:    Animated.Value 0..1 — 1 while the user drags (chip shrinks ~5%)
 */
import React from 'react';
import {Animated, View, StyleSheet} from 'react-native';

type Props = {
  pulse: Animated.Value;
  lift: Animated.Value;
  /** Outer ring color */
  color?: string;
};

export const MapPin: React.FC<Props> = ({pulse, lift, color = '#111827'}) => {
  return (
    <View style={styles.wrap} pointerEvents="none">
      {/* Pulse ring — loops forever */}
      <Animated.View
        style={[
          styles.pulse,
          {
            backgroundColor: color,
            opacity: pulse.interpolate({inputRange: [0, 1], outputRange: [0.35, 0]}),
            transform: [{scale: pulse.interpolate({inputRange: [0, 1], outputRange: [0.6, 2.2]})}],
          },
        ]}
      />
      {/* Tiny chip — scales down slightly while dragging */}
      <Animated.View
        style={[
          styles.chip,
          styles.chipShadow,
          {
            backgroundColor: color,
            transform: [{scale: lift.interpolate({inputRange: [0, 1], outputRange: [1, 0.9]})}],
          },
        ]}>
        <View style={styles.whiteBand}>
          <View style={[styles.centerDot, {backgroundColor: color}]} />
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulse: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  chip: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipShadow: {
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 6,
  },
  whiteBand: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});

export default MapPin;
