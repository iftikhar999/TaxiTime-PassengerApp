import React from 'react';
import {View, Text, TouchableOpacity, StyleSheet} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {Colors, Typography, Spacing} from '../../theme';

interface HeaderProps {
  title?: string;
  onBack?: () => void;
  rightAction?: React.ReactNode;
  transparent?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  onBack,
  rightAction,
  transparent = false,
}) => {
  return (
    <View style={[styles.container, transparent && styles.transparent]}>
      {onBack ? (
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Icon name="arrow-back" size={24} color={Colors.dark.text} />
        </TouchableOpacity>
      ) : (
        <View style={styles.backBtn} />
      )}
      {title ? (
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      ) : (
        <View style={{flex: 1}} />
      )}
      {rightAction ? rightAction : <View style={styles.backBtn} />}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.dark.background,
  },
  transparent: {backgroundColor: 'transparent'},
  backBtn: {width: 40, height: 40, justifyContent: 'center', alignItems: 'center'},
  title: {
    ...Typography.titleMedium,
    color: Colors.dark.text,
    flex: 1,
    textAlign: 'center',
  },
});
