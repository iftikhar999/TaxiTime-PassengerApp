import React from 'react';
import {View, StyleSheet} from 'react-native';
import {Colors, Spacing} from '../../theme';

export const Divider: React.FC<{spacing?: number}> = ({spacing = Spacing.lg}) => (
  <View style={[styles.divider, {marginVertical: spacing}]} />
);

const styles = StyleSheet.create({
  divider: {height: 1, backgroundColor: Colors.dark.border},
});
