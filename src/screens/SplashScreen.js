import React, { useEffect } from 'react';
import { View, StyleSheet, StatusBar, Text } from 'react-native';
import * as Animatable from 'react-native-animatable';
import PropTypes from 'prop-types';
import { colors, typography } from '../theme';

const SplashScreen = ({ navigation }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      // In a real app, you'd check for an existing auth token here
      // For now, we'll navigate to the Login screen.
      navigation.replace('Login');
    }, 2500); // 2.5-second delay for the splash screen

    return () => clearTimeout(timer);
  }, [navigation]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={colors.primary} />
      <Animatable.View
        animation="fadeIn"
        duration={1500}
        style={styles.logoContainer}
      >
        <Text style={styles.logoText}>A B Taxi</Text>
      </Animatable.View>
      <Animatable.Text
        animation="fadeInUp"
        duration={1000}
        delay={500}
        style={styles.tagline}
      >
        Your Ride, Your Way
      </Animatable.Text>
    </View>
  );
};

SplashScreen.propTypes = {
  navigation: PropTypes.shape({
    replace: PropTypes.func.isRequired,
  }).isRequired,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    ...typography.h1,
    fontSize: 48,
    color: colors.textInverse,
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  tagline: {
    ...typography.h3,
    color: colors.textInverse,
    marginTop: 8,
    opacity: 0.8,
  },
});

export default SplashScreen;