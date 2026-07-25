import React from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {Colors, Typography, BorderRadius, Spacing} from '../../theme';

type BadgeVariant = 'success' | 'warning' | 'error' | 'info' | 'default';

const variantColors: Record<BadgeVariant, {bg: string; text: string}> = {
  success: {bg: 'rgba(34,197,94,0.15)', text: Colors.dark.success},
  warning: {bg: 'rgba(234,179,8,0.15)', text: Colors.dark.warning},
  error: {bg: 'rgba(239,68,68,0.15)', text: Colors.dark.error},
  info: {bg: 'rgba(59,130,246,0.15)', text: Colors.dark.primary},
  default: {bg: Colors.dark.surfaceElevated, text: Colors.dark.textSecondary},
};

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
}

export const Badge: React.FC<BadgeProps> = ({label, variant = 'default'}) => {
  const c = variantColors[variant];
  return (
    <View style={[styles.badge, {backgroundColor: c.bg}]}>
      <Text style={[styles.text, {color: c.text}]}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    alignSelf: 'flex-start',
  },
  text: {...Typography.labelSmall},
});
