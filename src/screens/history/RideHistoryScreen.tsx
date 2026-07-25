import React, {useState, useEffect, useCallback} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, FlatList, RefreshControl, ActivityIndicator} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Card} from '../../components/ui/Card';
import {Badge} from '../../components/ui/Badge';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import apiClient from '../../services/apiClient';
import {API_ENDPOINTS} from '../../config/api';

type TabKey = 'upcoming' | 'completed' | 'cancelled';

interface Ride {
  id: string;
  pickup: string;
  dropoff: string;
  date: string;
  time: string;
  fare: string;
  company: string;
  driver: string;
  status: 'upcoming' | 'completed' | 'cancelled';
}

const TABS: {key: TabKey; label: string}[] = [
  {key: 'upcoming', label: 'Upcoming'},
  {key: 'completed', label: 'Completed'},
  {key: 'cancelled', label: 'Cancelled'},
];

/**
 * Map a raw job/ride object from the API into the shape our card expects.
 */
function mapRide(raw: any): Ride {
  // Determine tab-bucket status
  let status: Ride['status'] = 'completed';
  const rawStatus = (raw.status || '').toLowerCase();
  if (
    ['pending', 'assigned', 'dispatched', 'accepted', 'en_route', 'en-route', 'arrived', 'in_progress', 'in-progress', 'scheduled'].includes(rawStatus)
  ) {
    status = 'upcoming';
  } else if (['cancelled', 'canceled', 'noshow', 'no_show', 'no-show', 'rejected'].includes(rawStatus)) {
    status = 'cancelled';
  }

  // Format date/time from createdAt or scheduledTime
  const dateSource = raw.scheduledTime || raw.createdAt || raw.created_at;
  let dateStr = '';
  let timeStr = '';
  if (dateSource) {
    const d = new Date(dateSource);
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    dateStr = `${days[d.getDay()]}, ${months[d.getMonth()]} ${d.getDate()}`;
    const hours = d.getHours();
    const mins = d.getMinutes().toString().padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const h12 = hours % 12 || 12;
    timeStr = `${h12}:${mins} ${ampm}`;
  }

  // Fare: prefer finalAmount > actualFare > estimatedPrice
  const fareNum = raw.finalAmount ?? raw.actualFare ?? raw.estimatedPrice ?? raw.fare;
  const fare = fareNum != null ? `$${Number(fareNum).toFixed(2)}` : '--';

  return {
    id: raw.id || raw._id || '',
    pickup: raw.pickupAddress || raw.pickup_address || raw.pickup || '',
    dropoff: raw.dropoffAddress || raw.dropoff_address || raw.dropoff || '',
    date: dateStr,
    time: timeStr,
    fare,
    company: raw.companyName || raw.company?.name || raw.company || '',
    driver: raw.driverName || raw.driver?.name || raw.driver || '',
    status,
  };
}

export const RideHistoryScreen = ({navigation, route}: any) => {
  const [activeTab, setActiveTab] = useState<TabKey>('upcoming');
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [rides, setRides] = useState<Ride[]>([]);

  const fetchRides = useCallback(async () => {
    try {
      const res = await apiClient.get(API_ENDPOINTS.RIDES.HISTORY, {
        params: {page: 1, limit: 20},
      });
      const data = res.data;
      // API may return { rides: [...] }, { jobs: [...] }, { data: [...] }, or an array
      const list: any[] =
        data.rides || data.jobs || data.data || (Array.isArray(data) ? data : []);
      setRides(list.map(mapRide));
    } catch (_err) {
      // If the endpoint fails, fall back to empty
      setRides([]);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      await fetchRides();
      setLoading(false);
    };
    load();
  }, [fetchRides]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchRides();
    setRefreshing(false);
  }, [fetchRides]);

  const filtered = rides.filter(r => r.status === activeTab);

  const renderRide = ({item}: {item: Ride}) => (
    <Card style={styles.rideCard}>
      <View style={styles.routeRow}>
        <View style={styles.routeDots}>
          <View style={[styles.dot, {backgroundColor: Colors.dark.success}]} />
          <View style={styles.dotLine} />
          <View style={[styles.dot, {backgroundColor: Colors.dark.primary}]} />
        </View>
        <View style={styles.routeTexts}>
          <Text style={styles.routeText} numberOfLines={1}>{item.pickup}</Text>
          <Text style={styles.routeText} numberOfLines={1}>{item.dropoff}</Text>
        </View>
      </View>
      <Divider spacing={Spacing.md} />
      <View style={styles.rideInfo}>
        <View style={styles.rideInfoLeft}>
          <Text style={styles.rideDate}>
            {item.date}{item.time ? ` at ${item.time}` : ''}
          </Text>
          <Text style={styles.rideFare}>{item.fare}</Text>
          {item.company ? <Text style={styles.rideCompany}>{item.company}</Text> : null}
          {item.driver ? <Text style={styles.rideDriver}>{item.driver}</Text> : null}
        </View>
        <View style={styles.rideInfoRight}>
          <Badge
            label={
              item.status === 'completed'
                ? 'COMPLETED'
                : item.status === 'cancelled'
                ? 'CANCELLED'
                : 'UPCOMING'
            }
            variant={
              item.status === 'completed'
                ? 'success'
                : item.status === 'cancelled'
                ? 'error'
                : 'info'
            }
          />
          <TouchableOpacity
            style={styles.manageBtn}
            onPress={() => navigation.navigate('RideDetail', {rideId: item.id})}>
            <Text style={styles.manageBtnText}>Manage</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Card>
  );

  return (
    <Screen>
      <View style={styles.headerContainer}>
        <Text style={styles.headerTitle}>Activity</Text>
        <Text style={styles.headerSubtitle}>Review and manage your journeys</Text>
      </View>

      <Text style={styles.pullHint}>PULL TO SYNC</Text>

      <View style={styles.tabRow}>
        {TABS.map(tab => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, activeTab === tab.key && styles.tabActive]}
            onPress={() => setActiveTab(tab.key)}>
            <Text style={[styles.tabText, activeTab === tab.key && styles.tabTextActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.emptyContainer}>
          <ActivityIndicator size="large" color={Colors.dark.primary} />
          <Text style={styles.emptyText}>Loading rides...</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={item => item.id}
          renderItem={renderRide}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.dark.primary} />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Icon name="receipt-long" size={48} color={Colors.dark.textMuted} />
              <Text style={styles.emptyText}>No {activeTab} rides</Text>
            </View>
          }
        />
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  headerContainer: {paddingHorizontal: Spacing.xxl, paddingTop: Spacing.lg, paddingBottom: Spacing.sm},
  headerTitle: {...Typography.headlineLarge, color: Colors.dark.text},
  headerSubtitle: {...Typography.bodyMedium, color: Colors.dark.textSecondary, marginTop: Spacing.xs},
  pullHint: {
    ...Typography.labelSmall,
    color: Colors.dark.textMuted,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  tabRow: {
    flexDirection: 'row',
    marginHorizontal: Spacing.xxl,
    marginBottom: Spacing.lg,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: Spacing.sm + 2,
    alignItems: 'center',
    borderRadius: BorderRadius.sm,
  },
  tabActive: {backgroundColor: Colors.dark.primary},
  tabText: {...Typography.labelMedium, color: Colors.dark.textMuted},
  tabTextActive: {color: '#FFFFFF'},
  listContent: {paddingHorizontal: Spacing.xxl, paddingBottom: Spacing.xxxl},
  rideCard: {marginBottom: Spacing.md},
  routeRow: {flexDirection: 'row', alignItems: 'center'},
  routeDots: {alignItems: 'center', marginRight: Spacing.md, height: 44},
  dot: {width: 10, height: 10, borderRadius: 5},
  dotLine: {width: 2, flex: 1, backgroundColor: Colors.dark.border},
  routeTexts: {flex: 1, justifyContent: 'space-between', height: 44},
  routeText: {...Typography.bodyMedium, color: Colors.dark.text},
  rideInfo: {flexDirection: 'row', justifyContent: 'space-between'},
  rideInfoLeft: {flex: 1},
  rideDate: {...Typography.bodySmall, color: Colors.dark.textSecondary},
  rideFare: {...Typography.titleMedium, color: Colors.dark.text, marginTop: Spacing.xs},
  rideCompany: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 2},
  rideDriver: {...Typography.bodySmall, color: Colors.dark.textSecondary, marginTop: 2},
  rideInfoRight: {alignItems: 'flex-end', justifyContent: 'space-between'},
  manageBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.dark.primary,
    marginTop: Spacing.sm,
  },
  manageBtnText: {...Typography.labelSmall, color: Colors.dark.primary},
  emptyContainer: {alignItems: 'center', paddingVertical: Spacing.huge},
  emptyText: {...Typography.bodyMedium, color: Colors.dark.textMuted, marginTop: Spacing.md},
});
