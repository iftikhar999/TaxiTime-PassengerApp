import React from 'react';
import {View, Image, Text, StyleSheet} from 'react-native';
import {Colors, Typography, BorderRadius} from '../../theme';

interface AvatarProps {
  uri?: string;
  name?: string;
  size?: number;
}

export const Avatar: React.FC<AvatarProps> = ({uri, name, size = 48}) => {
  const initials = name
    ? name
        .split(' ')
        .map(n => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : '?';

  if (uri) {
    return (
      <Image source={{uri}} style={[styles.image, {width: size, height: size, borderRadius: size / 2}]} />
    );
  }
  return (
    <View style={[styles.fallback, {width: size, height: size, borderRadius: size / 2}]}>
      <Text style={[styles.initials, {fontSize: size * 0.38}]}>{initials}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  image: {backgroundColor: Colors.dark.surfaceElevated},
  fallback: {
    backgroundColor: Colors.dark.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  initials: {color: '#FFFFFF', fontWeight: '600'},
});
