import React, {useState} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, ScrollView} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Card} from '../../components/ui/Card';
import {Button} from '../../components/ui/Button';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';

interface Stop {
  id: string;
  type: 'pickup' | 'stop' | 'destination';
  address: string;
  placeholder?: string;
}

const INITIAL_STOPS: Stop[] = [
  {
    id: '1',
    type: 'pickup',
    address: '155 George St, The Rocks',
  },
  {
    id: '2',
    type: 'stop',
    address: 'Queen Victoria Building, 455 George St',
  },
  {
    id: '3',
    type: 'stop',
    address: '',
    placeholder: 'Add stop',
  },
  {
    id: '4',
    type: 'destination',
    address: 'The University of Sydney, Camperdown',
  },
];

const getDotColor = (type: Stop['type']) => {
  switch (type) {
    case 'pickup':
      return Colors.dark.success;
    case 'stop':
      return Colors.dark.warning;
    case 'destination':
      return Colors.dark.error;
  }
};

const getStopLabel = (stop: Stop, index: number, total: number) => {
  if (stop.type === 'pickup') return 'Pickup';
  if (stop.type === 'destination') return 'Destination';
  return `Stop ${index}`;
};

export const MultiStopEditorScreen = ({navigation}: any) => {
  const [stops, setStops] = useState<Stop[]>(INITIAL_STOPS);

  const removeStop = (id: string) => {
    setStops(prev => prev.filter(s => s.id !== id));
  };

  const addStop = () => {
    if (stops.length >= 6) return; // pickup + 4 stops + destination
    const newStop: Stop = {
      id: String(Date.now()),
      type: 'stop',
      address: '',
      placeholder: 'Add stop',
    };
    // Insert before the destination
    const destIndex = stops.findIndex(s => s.type === 'destination');
    const updated = [...stops];
    updated.splice(destIndex, 0, newStop);
    setStops(updated);
  };

  let stopCounter = 0;

  return (
    <Screen>
      <Header title="Plan your itinerary" onBack={() => navigation.goBack()} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Subtitle */}
        <Text style={styles.subtitle}>
          Add up to 4 stops for a seamless door-to-door experience
        </Text>

        {/* Stop list */}
        <View style={styles.stopList}>
          {stops.map((stop, index) => {
            if (stop.type === 'stop') stopCounter++;
            const currentStopNum = stopCounter;

            return (
              <View key={stop.id}>
                <View style={styles.stopRow}>
                  {/* Drag handle */}
                  <View style={styles.dragHandle}>
                    <Icon
                      name="drag-indicator"
                      size={20}
                      color={Colors.dark.textMuted}
                    />
                  </View>

                  {/* Dot + line */}
                  <View style={styles.dotContainer}>
                    <View
                      style={[
                        styles.dot,
                        {backgroundColor: getDotColor(stop.type)},
                      ]}
                    />
                    {index < stops.length - 1 && (
                      <View style={styles.connector} />
                    )}
                  </View>

                  {/* Address content */}
                  <View style={styles.addressContainer}>
                    <Text style={styles.stopLabel}>
                      {getStopLabel(stop, currentStopNum, stops.length)}
                    </Text>
                    <Text
                      style={[
                        styles.stopAddress,
                        !stop.address && styles.stopPlaceholder,
                      ]}
                      numberOfLines={1}>
                      {stop.address || stop.placeholder || 'Add stop'}
                    </Text>
                  </View>

                  {/* Remove button (only for intermediate stops) */}
                  {stop.type === 'stop' && (
                    <TouchableOpacity
                      style={styles.removeBtn}
                      onPress={() => removeStop(stop.id)}>
                      <Icon
                        name="close"
                        size={18}
                        color={Colors.dark.textMuted}
                      />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })}
        </View>

        {/* Add another stop */}
        {stops.length < 6 && (
          <TouchableOpacity style={styles.addStopBtn} onPress={addStop}>
            <Icon name="add-circle-outline" size={20} color={Colors.dark.primary} />
            <Text style={styles.addStopText}>Add Another Stop</Text>
          </TouchableOpacity>
        )}

        <Divider spacing={Spacing.xxl} />

        {/* Route summary card */}
        <Card style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Route Summary</Text>
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Icon name="access-time" size={18} color={Colors.dark.primary} />
              <Text style={styles.summaryValue}>42 mins</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Icon name="attach-money" size={18} color={Colors.dark.success} />
              <Text style={styles.summaryValue}>$54.20</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Icon name="straighten" size={18} color={Colors.dark.warning} />
              <Text style={styles.summaryValue}>16.4 km</Text>
            </View>
          </View>
          <Text style={styles.summarySubtext}>total distance</Text>
        </Card>
      </ScrollView>

      {/* Confirm CTA */}
      <View style={styles.ctaContainer}>
        <Button
          title="Confirm Route"
          onPress={() =>
            navigation.navigate('RideRequirements', {
              pickup: {address: '155 George St, The Rocks'},
              dropoff: {address: 'The University of Sydney, Camperdown'},
              stops: stops
                .filter(s => s.type === 'stop' && s.address)
                .map(s => ({address: s.address})),
            })
          }
        />
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.huge,
  },
  subtitle: {
    ...Typography.bodyMedium,
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.xxl,
  },
  stopList: {
    marginBottom: Spacing.lg,
  },
  stopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    minHeight: 64,
    paddingVertical: Spacing.sm,
  },
  dragHandle: {
    width: 28,
    paddingTop: 8,
    alignItems: 'center',
  },
  dotContainer: {
    width: 24,
    alignItems: 'center',
    paddingTop: 10,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  connector: {
    width: 2,
    flex: 1,
    backgroundColor: Colors.dark.border,
    marginTop: 4,
    minHeight: 24,
  },
  addressContainer: {
    flex: 1,
    paddingLeft: Spacing.md,
    paddingVertical: 2,
  },
  stopLabel: {
    ...Typography.labelSmall,
    color: Colors.dark.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  stopAddress: {
    ...Typography.bodyMedium,
    color: Colors.dark.text,
  },
  stopPlaceholder: {
    color: Colors.dark.textMuted,
    fontStyle: 'italic',
  },
  removeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.dark.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  addStopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingLeft: 52,
  },
  addStopText: {
    ...Typography.labelMedium,
    color: Colors.dark.primary,
    marginLeft: Spacing.sm,
  },
  summaryCard: {
    alignItems: 'center',
  },
  summaryTitle: {
    ...Typography.labelMedium,
    color: Colors.dark.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: Spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
  },
  summaryValue: {
    ...Typography.titleMedium,
    color: Colors.dark.text,
    marginLeft: Spacing.xs,
  },
  summaryDivider: {
    width: 1,
    height: 20,
    backgroundColor: Colors.dark.border,
  },
  summarySubtext: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    marginTop: Spacing.xs,
  },
  ctaContainer: {
    padding: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.border,
    backgroundColor: Colors.dark.background,
  },
});
