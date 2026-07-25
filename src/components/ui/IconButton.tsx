import React from 'react';
import {TouchableOpacity, StyleSheet, ViewStyle} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {Colors, BorderRadius} from '../../theme';

interface IconButtonProps {
  name: string;
  onPress: () => void;
  size?: number;
  color?: string;
  bgColor?: string;
  style?: ViewStyle;
}

export const IconButton: React.FC<IconButtonProps> = ({
  name,
  onPress,
  size = 24,
  color = Colors.dark.text,
  bgColor = Colors.dark.surface,
  style,
}) => (
  <TouchableOpacity
    style={[styles.btn, {backgroundColor: bgColor, width: size + 16, height: size + 16}, style]}
    onPress={onPress}
    activeOpacity={0.7}>
    <Icon name={name} size={size} color={color} />
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  btn: {
    borderRadius: BorderRadius.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
