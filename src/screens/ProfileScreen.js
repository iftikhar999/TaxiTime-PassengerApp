import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  StatusBar,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import PropTypes from 'prop-types';
import Toast from 'react-native-toast-message';
import { colors, typography, spacing, borderRadius, shadows } from '../theme';
import Button from '../components/Button';
import userService from '../services/userService';
import authService from '../services/authService';

const userProfile = {
  name: 'John Doe',
  email: 'john.doe@example.com',
  avatar: 'https://i.pravatar.cc/150?u=a042581f4e29026704d',
  memberSince: '2023',
};

const MenuItem = ({ icon, title, onPress, isSwitch, value, onValueChange }) => (
  <TouchableOpacity style={styles.menuItem} onPress={onPress} disabled={isSwitch}>
    <Icon name={icon} size={24} color={colors.primary} style={styles.menuIcon} />
    <Text style={styles.menuTitle}>{title}</Text>
    {isSwitch ? (
      <Switch
        trackColor={{ false: colors.border, true: colors.primary }}
        thumbColor={colors.surface}
        ios_backgroundColor={colors.border}
        onValueChange={onValueChange}
        value={value}
      />
    ) : (
      <Icon name="chevron-right" size={24} color={colors.textSecondary} />
    )}
  </TouchableOpacity>
);

MenuItem.propTypes = {
  icon: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  onPress: PropTypes.func,
  isSwitch: PropTypes.bool,
  value: PropTypes.bool,
  onValueChange: PropTypes.func,
};

MenuItem.defaultProps = {
  onPress: () => {},
  isSwitch: false,
  value: false,
  onValueChange: () => {},
};

const ProfileScreen = ({ navigation }) => {
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [userProfile, setUserProfile] = useState({
    name: 'John Doe',
    email: 'john.doe@example.com',
    avatar: 'https://i.pravatar.cc/150?u=a042581f4e29026704d',
    memberSince: '2023',
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadUserProfile();
  }, []);

  const loadUserProfile = async () => {
    try {
      setLoading(true);
      const result = await userService.getProfile();
      if (result.success) {
        setUserProfile({
          name: result.user.name,
          email: result.user.email,
          avatar: result.user.avatar,
          memberSince: new Date(result.user.createdAt).getFullYear().toString(),
        });
      }
    } catch (error) {
      console.error('Error loading profile:', error);
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: 'Failed to load profile',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              await authService.logout();
              Toast.show({
                type: 'success',
                text1: 'Logged Out',
                text2: 'You have been successfully logged out',
              });
              navigation.navigate('Login');
            } catch (error) {
              console.error('Logout error:', error);
              Toast.show({
                type: 'error',
                text1: 'Error',
                text2: 'Failed to logout',
              });
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.avatarContainer}>
            <Icon name="person" size={60} color={colors.textInverse} />
          </View>
          <Text style={styles.userName}>{userProfile.name}</Text>
          <Text style={styles.memberSince}>
            Member since {userProfile.memberSince}
          </Text>
        </View>

        <View style={styles.menuSection}>
          <MenuItem icon="person-outline" title="Edit Profile" onPress={() => {}} />
          <MenuItem icon="payment" title="Payment Methods" onPress={() => {}} />
          <MenuItem icon="history" title="Ride History" onPress={() => navigation.navigate('Rides')} />
        </View>

        <View style={styles.menuSection}>
          <MenuItem
            icon="notifications-none"
            title="Notifications"
            isSwitch
            value={notificationsEnabled}
            onValueChange={setNotificationsEnabled}
          />
          <MenuItem icon="help-outline" title="Help & Support" onPress={() => {}} />
          <MenuItem icon="info-outline" title="About" onPress={() => {}} />
        </View>

        <View style={styles.logoutButtonContainer}>
          <Button
            title="Logout"
            onPress={handleLogout}
            variant="danger"
            size="large"
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

ProfileScreen.propTypes = {
  navigation: PropTypes.shape({
    navigate: PropTypes.func.isRequired,
  }).isRequired,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    backgroundColor: colors.primary,
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  avatarContainer: {
    width: 100,
    height: 100,
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
    ...shadows.lg,
  },
  userName: {
    ...typography.h2,
    color: colors.textInverse,
  },
  memberSince: {
    ...typography.body,
    color: colors.textInverse,
    opacity: 0.8,
    marginTop: spacing.xs,
  },
  menuSection: {
    marginTop: spacing.lg,
    backgroundColor: colors.surface,
    marginHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    ...shadows.sm,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  menuIcon: {
    marginRight: spacing.lg,
  },
  menuTitle: {
    ...typography.h3,
    color: colors.text,
    flex: 1,
  },
  logoutButtonContainer: {
    padding: spacing.lg,
    marginTop: spacing.lg,
  },
});

export default ProfileScreen;