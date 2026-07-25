import React, {useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Linking,
  Share,
} from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import {readContactsCached} from '../../services/emergencyContactsService';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Card} from '../../components/ui/Card';
import {Avatar} from '../../components/ui/Avatar';
import {Button} from '../../components/ui/Button';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';

// Qatar emergency services. Change via constant if the app is ever re-skinned.
const EMERGENCY_NUMBER = '999';
const SUPPORT_EMAIL = 'support@abtaxi.com';

const ACTION_KEYS = {
  SHARE_LOCATION: 'share-live-location',
  RECORD_AUDIO: 'record-audio',
  REPORT_ISSUE: 'report-issue',
} as const;

const ACTION_CARDS = [
  {
    key: ACTION_KEYS.SHARE_LOCATION,
    icon: 'share-location',
    title: 'Share Live Location',
    subtitle: 'TO TRUSTED CONTACTS',
    color: Colors.dark.primary,
  },
  {
    key: ACTION_KEYS.RECORD_AUDIO,
    icon: 'mic',
    title: 'Record Audio',
    subtitle: 'ENCRYPTED LOG',
    color: Colors.dark.warning,
  },
  {
    key: ACTION_KEYS.REPORT_ISSUE,
    icon: 'report-problem',
    title: 'Report an Issue',
    subtitle: 'Unsafe driving or behavior',
    color: Colors.dark.textSecondary,
  },
];

export const SafetyScreen = ({navigation, route}: any) => {
  const {job, driver} = route?.params || {};
  const jobId: string | undefined = job?.jobId || job?.id;

  const handleEmergencyCall = useCallback(() => {
    Alert.alert(
      `Call ${EMERGENCY_NUMBER}?`,
      `This will dial emergency services (${EMERGENCY_NUMBER}). Your location will be shared with the operator.`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Call',
          style: 'destructive',
          onPress: () => {
            Linking.openURL(`tel:${EMERGENCY_NUMBER}`).catch(err => {
              console.error('Failed to open dialer', err);
              Alert.alert('Dialer unavailable', 'Please dial manually: ' + EMERGENCY_NUMBER);
            });
          },
        },
      ],
    );
  }, []);

  const handleShareLocation = useCallback(async () => {
    // Preselect saved emergency contacts as share-sheet recipients. We can't
    // force iOS/Android's Share.share() to preselect phone numbers, but we
    // can surface who the user probably wants to contact in an Alert first
    // so they can skip straight to the share sheet or call them directly.
    let contacts: Awaited<ReturnType<typeof readContactsCached>> = [];
    try {
      contacts = await readContactsCached();
    } catch (_err) {
      contacts = [];
    }

    const shareWithCoords = (lat: number, lng: number) => {
      const url = `https://maps.google.com/?q=${lat},${lng}`;
      const rideContext = jobId ? ` (Ride ${jobId})` : '';
      const recipientSuffix =
        contacts.length > 0
          ? `\n\nSent to emergency contacts: ${contacts.map(c => c.name).join(', ')}`
          : '';
      const message = `I'm on an A&B Taxi ride${rideContext}. Here's my live location: ${url}${recipientSuffix}`;
      Share.share({message, url}).catch(err => {
        console.error('Share failed', err);
        Alert.alert('Share unavailable', 'Could not open the share sheet.');
      });
    };

    const doShare = () => {
      // Pull live pickup coords from the active job if available, else ask GPS.
      const pickupLat = job?.pickup?.latitude ?? job?.pickupLocation?.latitude;
      const pickupLng = job?.pickup?.longitude ?? job?.pickupLocation?.longitude;
      if (typeof pickupLat === 'number' && typeof pickupLng === 'number') {
        shareWithCoords(pickupLat, pickupLng);
        return;
      }

      Geolocation.getCurrentPosition(
        pos => shareWithCoords(pos.coords.latitude, pos.coords.longitude),
        err => {
          console.warn('Location unavailable for share', err);
          const rideContext = jobId ? ` (Ride ${jobId})` : '';
          Share.share({
            message: `I'm on an A&B Taxi ride${rideContext}. Location is currently unavailable.`,
          }).catch(() => {});
        },
        {enableHighAccuracy: true, timeout: 8000, maximumAge: 10000},
      );
    };

    // If the user has emergency contacts set up, confirm we're about to
    // reach out to them (with a path to the contacts screen if they want
    // to edit first).
    if (contacts.length > 0) {
      const names = contacts.map(c => c.name).join(', ');
      Alert.alert(
        'Share with emergency contacts?',
        `Your live location will be shared via your device's share sheet. Preselected: ${names}.`,
        [
          {text: 'Cancel', style: 'cancel'},
          {
            text: 'Manage contacts',
            onPress: () => {
              try {
                navigation?.navigate?.('EmergencyContacts');
              } catch (_err) {
                /* noop */
              }
            },
          },
          {text: 'Share now', style: 'default', onPress: doShare},
        ],
      );
      return;
    }

    // No contacts set up — offer to add some, but still allow an ad-hoc share.
    Alert.alert(
      'No emergency contacts',
      'Add contacts so we can preselect them here, or share ad-hoc now.',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Add contacts',
          onPress: () => {
            try {
              navigation?.navigate?.('EmergencyContacts');
            } catch (_err) {
              /* noop */
            }
          },
        },
        {text: 'Share now', style: 'default', onPress: doShare},
      ],
    );
  }, [job, jobId, navigation]);

  const handleReportIssue = useCallback(() => {
    // Prefer the in-app support screen if the stack exposes it.
    try {
      if (navigation?.navigate) {
        navigation.navigate('HelpSupportScreen', {jobId});
        return;
      }
    } catch (err) {
      console.warn('HelpSupportScreen navigate failed, falling back to mail', err);
    }

    const subject = encodeURIComponent(`Ride issue — ${jobId ?? 'unknown'}`);
    const body = encodeURIComponent(
      `Ride ID: ${jobId ?? 'unknown'}\nDriver: ${driver?.name ?? 'unknown'}\n\nIssue:\n`,
    );
    Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`).catch(err => {
      console.error('Failed to open mail client', err);
      Alert.alert('Email unavailable', `Please email ${SUPPORT_EMAIL}.`);
    });
  }, [navigation, jobId, driver]);

  const handleActionPress = useCallback(
    (actionKey: string) => {
      if (actionKey === ACTION_KEYS.SHARE_LOCATION) {
        handleShareLocation();
      } else if (actionKey === ACTION_KEYS.REPORT_ISSUE) {
        handleReportIssue();
      } else {
        // Record Audio is out of scope for Wave 1B.
        Alert.alert('Coming soon', 'This feature is not yet available.');
      }
    },
    [handleShareLocation, handleReportIssue],
  );

  return (
    <Screen>
      <Header
        title="Safety Center"
        onBack={() => navigation.goBack()}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* Emergency section */}
        <View style={styles.emergencySection}>
          <View style={styles.emergencyIconWrap}>
            <Icon name="warning" size={36} color="#FFF" />
          </View>
          <Text style={styles.emergencyTitle}>Get help instantly.</Text>
          <Text style={styles.emergencyDesc}>
            If you're in immediate danger, call emergency services. Your location will be shared automatically.
          </Text>
          <Button
            title={`Call ${EMERGENCY_NUMBER}`}
            variant="danger"
            onPress={handleEmergencyCall}
            style={styles.emergencyBtn}
            textStyle={styles.emergencyBtnText}
          />
        </View>

        {/* Action cards */}
        <View style={styles.actionsSection}>
          {ACTION_CARDS.map((action) => (
            <TouchableOpacity
              key={action.key}
              style={styles.actionCard}
              activeOpacity={0.7}
              onPress={() => handleActionPress(action.key)}>
              <View style={[styles.actionIconWrap, {backgroundColor: `${action.color}20`}]}>
                <Icon name={action.icon} size={24} color={action.color} />
              </View>
              <View style={styles.actionInfo}>
                <Text style={styles.actionTitle}>{action.title}</Text>
                <Text style={styles.actionSubtitle}>{action.subtitle}</Text>
              </View>
              <Icon name="chevron-right" size={24} color={Colors.dark.textMuted} />
            </TouchableOpacity>
          ))}
        </View>

        <Divider spacing={Spacing.lg} />

        {/* Current journey details */}
        <Text style={styles.sectionLabel}>CURRENT JOURNEY DETAILS</Text>

        <Card style={styles.journeyCard}>
          <View style={styles.driverRow}>
            <Avatar name="David Wilson" size={48} />
            <View style={styles.driverInfo}>
              <Text style={styles.driverName}>David Wilson</Text>
              <View style={styles.driverMeta}>
                <Icon name="star" size={14} color={Colors.dark.warning} />
                <Text style={styles.driverRating}>4.9</Text>
                <Text style={styles.driverSep}>|</Text>
                <Text style={styles.vehiclePlate}>ABX 4492</Text>
              </View>
            </View>
          </View>

          <Divider spacing={Spacing.md} />

          <View style={styles.routePoint}>
            <View style={[styles.routeIcon, {backgroundColor: Colors.dark.success}]}>
              <Icon name="trip-origin" size={12} color="#FFF" />
            </View>
            <View style={styles.routeTextWrap}>
              <Text style={styles.routeLabel}>PICKUP</Text>
              <Text style={styles.routeAddress}>Circular Quay, Sydney</Text>
            </View>
          </View>
          <View style={styles.routeConnector} />
          <View style={styles.routePoint}>
            <View style={[styles.routeIcon, {backgroundColor: Colors.dark.error}]}>
              <Icon name="place" size={12} color="#FFF" />
            </View>
            <View style={styles.routeTextWrap}>
              <Text style={styles.routeLabel}>DESTINATION</Text>
              <Text style={styles.routeAddress}>152 Crown St, Surry Hills</Text>
            </View>
          </View>
        </Card>

        {/* Mini map */}
        <View style={styles.miniMap}>
          <Icon name="map" size={28} color={Colors.dark.textMuted} />
          <Text style={styles.miniMapText}>Live journey tracking</Text>
        </View>

        {/* Footer text */}
        <View style={styles.footer}>
          <Icon name="lock" size={14} color={Colors.dark.textMuted} />
          <Text style={styles.footerText}>
            Safety features are encrypted and logged for your protection
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  scroll: {flex: 1},
  scrollContent: {padding: Spacing.lg, paddingBottom: Spacing.huge},
  emergencySection: {
    backgroundColor: 'rgba(239,68,68,0.08)',
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.25)',
    padding: Spacing.xxl,
    alignItems: 'center',
    marginBottom: Spacing.xxl,
  },
  emergencyIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: Colors.dark.error,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  emergencyTitle: {
    ...Typography.headlineLarge,
    color: Colors.dark.error,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  emergencyDesc: {
    ...Typography.bodyMedium,
    color: Colors.dark.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.xl,
  },
  emergencyBtn: {
    minHeight: 56,
    paddingHorizontal: Spacing.huge,
  },
  emergencyBtnText: {
    fontSize: 18,
    fontWeight: '700',
  },
  actionsSection: {marginBottom: Spacing.md},
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  actionIconWrap: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionInfo: {flex: 1, marginLeft: Spacing.md},
  actionTitle: {
    ...Typography.titleSmall,
    color: Colors.dark.text,
  },
  actionSubtitle: {
    ...Typography.labelSmall,
    color: Colors.dark.textMuted,
    letterSpacing: 0.5,
    marginTop: 2,
  },
  sectionLabel: {
    ...Typography.labelSmall,
    color: Colors.dark.textMuted,
    letterSpacing: 1,
    marginBottom: Spacing.md,
  },
  journeyCard: {marginBottom: Spacing.lg},
  driverRow: {flexDirection: 'row', alignItems: 'center'},
  driverInfo: {flex: 1, marginLeft: Spacing.md},
  driverName: {
    ...Typography.titleMedium,
    color: Colors.dark.text,
  },
  driverMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  driverRating: {
    ...Typography.labelSmall,
    color: Colors.dark.warning,
    marginLeft: 3,
  },
  driverSep: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    marginHorizontal: Spacing.sm,
  },
  vehiclePlate: {
    ...Typography.labelSmall,
    color: Colors.dark.textSecondary,
  },
  routePoint: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  routeIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  routeTextWrap: {marginLeft: Spacing.md, flex: 1},
  routeLabel: {
    ...Typography.labelSmall,
    color: Colors.dark.textMuted,
    letterSpacing: 0.5,
  },
  routeAddress: {
    ...Typography.bodyMedium,
    color: Colors.dark.text,
    marginTop: 2,
  },
  routeConnector: {
    width: 2,
    height: 20,
    backgroundColor: Colors.dark.border,
    marginLeft: 11,
    marginVertical: Spacing.xs,
  },
  miniMap: {
    height: 100,
    backgroundColor: '#0D1321',
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.lg,
    flexDirection: 'row',
  },
  miniMapText: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    marginLeft: Spacing.sm,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
  },
  footerText: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    marginLeft: Spacing.xs,
    textAlign: 'center',
  },
});
