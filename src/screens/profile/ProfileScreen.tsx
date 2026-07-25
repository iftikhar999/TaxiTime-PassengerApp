import React, {useCallback, useEffect, useState} from 'react';
import {View, Text, StyleSheet, ScrollView, TouchableOpacity} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useFocusEffect} from '@react-navigation/native';
import {Screen} from '../../components/layout/Screen';
import {Avatar} from '../../components/ui/Avatar';
import {Card} from '../../components/ui/Card';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {useAuthStore} from '../../store/authStore';
import apiClient from '../../services/apiClient';

type ProfileStats = {
  totalTrips: number;
  rating: {average: number | null; count: number};
  wallet: {balance: number; currency: string};
};

const formatWallet = (n: number, currency: string) => {
  // Compact formatting for the small stat tile: $0, $12, $1.2k, $14.5k
  const abs = Math.abs(n);
  const symbol = currency === 'USD' ? '$' : currency === 'NZD' ? '$' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '';
  if (abs >= 1000) return `${symbol}${(n / 1000).toFixed(1)}k`;
  return `${symbol}${n.toFixed(n % 1 === 0 ? 0 : 2)}`;
};

const MENU_ITEMS = [
  {icon: 'bookmark', label: 'Saved Places', screen: 'SavedPlaces'},
  {icon: 'credit-card', label: 'Payment Methods', screen: 'PaymentMethods'},
  {icon: 'local-offer', label: 'Promo Codes', screen: 'PromoCodes'},
  {icon: 'history', label: 'Ride History', screen: 'Activity'},
  {icon: 'account-balance-wallet', label: 'Wallet', screen: 'Wallet'},
  {icon: 'settings', label: 'Settings', screen: 'Settings'},
  {icon: 'contact-emergency', label: 'Emergency Contacts', screen: 'EmergencyContacts'},
  {icon: 'help-outline', label: 'Help & Support', screen: 'HelpSupport'},
];

export const ProfileScreen = ({navigation, route}: any) => {
  const user = useAuthStore(s => s.user);
  const logout = useAuthStore(s => s.logout);
  const [stats, setStats] = useState<ProfileStats | null>(null);

  const fullName = user
    ? `${user.firstName} ${user.lastName}`.trim()
    : 'Rider';

  // Refetch on focus so trips/wallet stay fresh after a ride completes.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        try {
          const res = await apiClient.get('/api/passenger/me/stats');
          const data = res.data?.data;
          if (!cancelled && data) setStats(data);
        } catch (_err) {
          // Network/auth failure — leave stats null so UI falls back to '--'
          // and the user-store rating still shows where available.
        }
      })();
      return () => { cancelled = true; };
    }, [])
  );

  const handleMenuPress = (screen: string) => {
    if (screen === 'Activity') {
      // Switch to Activity tab
      navigation.navigate('Activity');
    } else {
      navigation.navigate(screen);
    }
  };

  const handleLogout = async () => {
    logout();
    try {
      await AsyncStorage.multiRemove(['auth_token', 'refresh_token', 'user_profile']);
    } catch (_err) {
      // Ignore storage errors on logout
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Profile Header */}
        <View style={styles.profileHeader}>
          <Avatar name={fullName} uri={user?.avatar} size={80} />
          <Text style={styles.profileName}>{fullName}</Text>
          <Text style={styles.profileEmail}>{user?.email || ''}</Text>
          <Text style={styles.profilePhone}>{user?.phone || ''}</Text>
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <View style={styles.statIconRow}>
              <Icon name="star" size={16} color={Colors.dark.warning} />
              <Text style={styles.statValue}>
                {stats?.rating?.average != null
                  ? stats.rating.average.toFixed(2)
                  : user?.rating?.average != null
                    ? user.rating.average.toFixed(2)
                    : '—'}
              </Text>
            </View>
            <Text style={styles.statLabel}>
              {stats?.rating?.count != null
                ? `${stats.rating.count} RATINGS`
                : user?.rating?.count != null
                  ? `${user.rating.count} RATINGS`
                  : 'Rating'}
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{stats?.totalTrips ?? '—'}</Text>
            <Text style={styles.statLabel}>TOTAL TRIPS</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>
              {stats ? formatWallet(stats.wallet.balance, stats.wallet.currency) : '—'}
            </Text>
            <Text style={styles.statLabel}>WALLET</Text>
          </View>
        </View>

        {/* Menu Items */}
        <Card style={styles.menuCard}>
          {MENU_ITEMS.map((item, idx) => (
            <React.Fragment key={item.screen}>
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => handleMenuPress(item.screen)}>
                <Icon name={item.icon} size={22} color={Colors.dark.textSecondary} />
                <Text style={styles.menuLabel}>{item.label}</Text>
                <Icon name="chevron-right" size={22} color={Colors.dark.textMuted} />
              </TouchableOpacity>
              {idx < MENU_ITEMS.length - 1 && <Divider spacing={0} />}
            </React.Fragment>
          ))}
        </Card>

        {/* Log Out */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Icon name="logout" size={20} color={Colors.dark.error} />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {padding: Spacing.xxl, paddingBottom: Spacing.huge},
  profileHeader: {alignItems: 'center', marginBottom: Spacing.xxl},
  profileName: {...Typography.headlineMedium, color: Colors.dark.text, marginTop: Spacing.lg},
  profileEmail: {...Typography.bodyMedium, color: Colors.dark.textSecondary, marginTop: Spacing.xs},
  profilePhone: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 2},
  statsRow: {
    flexDirection: 'row',
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.xxl,
    alignItems: 'center',
  },
  statItem: {flex: 1, alignItems: 'center'},
  statIconRow: {flexDirection: 'row', alignItems: 'center'},
  statValue: {...Typography.titleMedium, color: Colors.dark.text},
  statLabel: {...Typography.labelSmall, color: Colors.dark.textMuted, marginTop: 4},
  statDivider: {width: 1, height: 36, backgroundColor: Colors.dark.border},
  menuCard: {padding: 0, overflow: 'hidden'},
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
  },
  menuLabel: {...Typography.bodyMedium, color: Colors.dark.text, flex: 1, marginLeft: Spacing.lg},
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xxl,
    paddingVertical: Spacing.lg,
  },
  logoutText: {...Typography.labelLarge, color: Colors.dark.error, marginLeft: Spacing.sm},
});
