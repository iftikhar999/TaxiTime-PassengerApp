import React from 'react';
import {View, StatusBar, StyleSheet, ViewStyle} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Colors} from '../../theme';

interface ScreenProps {
  children: React.ReactNode;
  style?: ViewStyle;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
  dark?: boolean;
}

export const Screen: React.FC<ScreenProps> = ({
  children,
  style,
  // Default to all four edges — strict safe area on every screen so
  // the system status bar / notch never bleeds over the header and
  // the gesture / nav bar never sits on top of buttons. Screens that
  // need to bleed edge-to-edge (e.g. full-screen maps) can override.
  edges = ['top', 'bottom', 'left', 'right'],
  dark = true,
}) => {
  const colors = dark ? Colors.dark : Colors.light;
  return (
    <SafeAreaView
      edges={edges}
      style={[styles.container, {backgroundColor: colors.background}, style]}>
      <StatusBar
        barStyle={dark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.statusBar}
      />
      {children}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1},
});
