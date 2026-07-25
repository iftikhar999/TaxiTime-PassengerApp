import React, {useState, useEffect, useCallback} from 'react';
import {View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import apiClient from '../../services/apiClient';

type TabKey = 'all' | 'rides' | 'payments' | 'promos';

const TABS: {key: TabKey; label: string}[] = [
  {key: 'all', label: 'All'},
  {key: 'rides', label: 'Rides'},
  {key: 'payments', label: 'Payments'},
  {key: 'promos', label: 'Promos'},
];

interface Notification {
  id: string;
  title: string;
  body: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

function getRelativeTime(dateString: string): string {
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin} min ago`;
  if (diffHr < 24) return `${diffHr} hr${diffHr > 1 ? 's' : ''} ago`;
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay} days ago`;
  return date.toLocaleDateString('en-AU', {day: 'numeric', month: 'short'});
}

function getNotificationIcon(type: string): {icon: string; color: string} {
  if (type.startsWith('JOB_')) {
    return {icon: 'local-taxi', color: Colors.dark.primary};
  }
  if (type.startsWith('PAYMENT_')) {
    return {icon: 'credit-card', color: Colors.dark.success};
  }
  if (type === 'PROMOTION') {
    return {icon: 'local-offer', color: Colors.dark.warning};
  }
  return {icon: 'info', color: Colors.dark.textMuted};
}

function getCategory(type: string): 'rides' | 'payments' | 'promos' | 'other' {
  if (type.startsWith('JOB_')) return 'rides';
  if (type.startsWith('PAYMENT_')) return 'payments';
  if (type === 'PROMOTION') return 'promos';
  return 'other';
}

export const NotificationsScreen = ({navigation, route}: any) => {
  const [activeTab, setActiveTab] = useState<TabKey>('all');
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [markingRead, setMarkingRead] = useState(false);

  const fetchNotifications = useCallback(async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/api/notifications', {
        params: {page: 1, limit: 20},
      });
      const data = response.data?.data ?? response.data?.notifications ?? response.data ?? [];
      setNotifications(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleMarkAllRead = async () => {
    try {
      setMarkingRead(true);
      await apiClient.put('/api/notifications/read-all');
      setNotifications(prev => prev.map(n => ({...n, isRead: true})));
    } catch (error) {
      console.error('Failed to mark all as read:', error);
    } finally {
      setMarkingRead(false);
    }
  };

  const filtered =
    activeTab === 'all'
      ? notifications
      : notifications.filter(n => getCategory(n.type) === activeTab);

  const hasUnread = notifications.some(n => !n.isRead);

  const renderNotification = ({item}: {item: Notification}) => {
    const {icon, color} = getNotificationIcon(item.type);
    return (
      <TouchableOpacity style={[styles.notifRow, !item.isRead && styles.notifUnread]}>
        <View style={[styles.notifIcon, {backgroundColor: `${color}20`}]}>
          <Icon name={icon} size={22} color={color} />
        </View>
        <View style={styles.notifContent}>
          <View style={styles.notifHeader}>
            <Text style={styles.notifTitle}>{item.title}</Text>
            <View style={styles.notifMeta}>
              {!item.isRead && <View style={styles.unreadDot} />}
              <Text style={styles.notifTime}>{getRelativeTime(item.createdAt)}</Text>
            </View>
          </View>
          <Text style={styles.notifBody} numberOfLines={2}>
            {item.body}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <Screen>
      <View style={styles.headerContainer}>
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>Notifications</Text>
          {hasUnread && (
            <TouchableOpacity
              style={styles.markReadBtn}
              onPress={handleMarkAllRead}
              disabled={markingRead}>
              {markingRead ? (
                <ActivityIndicator size="small" color={Colors.dark.primary} />
              ) : (
                <Text style={styles.markReadText}>Mark all read</Text>
              )}
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.headerSubtitle}>
          Stay updated with your latest journeys and promotions
        </Text>
      </View>

      {/* Segment Tabs */}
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

      <Text style={styles.swipeHint}>Swipe to dismiss</Text>

      {loading ? (
        <View style={styles.emptyContainer}>
          <ActivityIndicator size="large" color={Colors.dark.primary} />
          <Text style={styles.emptyText}>Loading notifications...</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={item => item.id}
          renderItem={renderNotification}
          ItemSeparatorComponent={() => <Divider spacing={0} />}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Icon name="notifications-none" size={48} color={Colors.dark.textMuted} />
              <Text style={styles.emptyText}>No notifications</Text>
            </View>
          }
        />
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  headerContainer: {paddingHorizontal: Spacing.xxl, paddingTop: Spacing.lg, paddingBottom: Spacing.sm},
  headerRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  headerTitle: {...Typography.headlineLarge, color: Colors.dark.text},
  headerSubtitle: {...Typography.bodySmall, color: Colors.dark.textSecondary, marginTop: Spacing.xs},
  markReadBtn: {paddingVertical: Spacing.xs, paddingHorizontal: Spacing.sm},
  markReadText: {...Typography.labelSmall, color: Colors.dark.primary},
  tabRow: {
    flexDirection: 'row',
    marginHorizontal: Spacing.xxl,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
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
  swipeHint: {
    ...Typography.labelSmall,
    color: Colors.dark.textMuted,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  listContent: {paddingBottom: Spacing.xxxl},
  notifRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.xxl,
    paddingVertical: Spacing.lg,
  },
  notifUnread: {backgroundColor: 'rgba(59,130,246,0.05)'},
  notifIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifContent: {flex: 1, marginLeft: Spacing.md},
  notifHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  notifTitle: {...Typography.titleSmall, color: Colors.dark.text},
  notifMeta: {flexDirection: 'row', alignItems: 'center'},
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.dark.primary,
    marginRight: Spacing.xs,
  },
  notifTime: {...Typography.bodySmall, color: Colors.dark.textMuted},
  notifBody: {...Typography.bodySmall, color: Colors.dark.textSecondary, marginTop: 4},
  emptyContainer: {alignItems: 'center', paddingVertical: Spacing.huge},
  emptyText: {...Typography.bodyMedium, color: Colors.dark.textMuted, marginTop: Spacing.md},
});
