import React from 'react';
import {View, Text, StyleSheet, ScrollView, TouchableOpacity} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Badge} from '../../components/ui/Badge';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';

const SERVICE_TYPES = [
  {
    id: 'taxi',
    icon: 'local-taxi',
    title: 'TAXI',
    description: 'Get a ride anywhere',
    badge: 'Most Popular',
    screen: null, // goBack for taxi
  },
  {
    id: 'delivery',
    icon: 'inventory-2',
    title: 'DELIVERY',
    description: 'Send a package',
    badge: null,
    screen: 'DeliveryBooking',
  },
  {
    id: 'food',
    icon: 'restaurant',
    title: 'FOOD',
    description: 'Order food delivery',
    badge: null,
    screen: 'DeliveryBooking',
  },
  {
    id: 'courier',
    icon: 'local-shipping',
    title: 'COURIER',
    description: 'Multi-stop logistics',
    badge: null,
    screen: 'CourierBooking',
  },
];

export const ServiceTypeSelectorScreen = ({navigation, route}: any) => {
  const handleSelect = (service: typeof SERVICE_TYPES[0]) => {
    if (!service.screen) {
      navigation.goBack();
    } else {
      navigation.navigate(service.screen);
    }
  };

  return (
    <Screen>
      <Header title="Choose Service" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.subtitle}>What would you like to do today?</Text>

        {SERVICE_TYPES.map(service => (
          <TouchableOpacity
            key={service.id}
            style={styles.serviceCard}
            onPress={() => handleSelect(service)}
            activeOpacity={0.7}>
            <View style={styles.serviceIconWrap}>
              <Icon name={service.icon} size={32} color={Colors.dark.primary} />
            </View>
            <View style={styles.serviceInfo}>
              <View style={styles.serviceTitleRow}>
                <Text style={styles.serviceTitle}>{service.title}</Text>
                {service.badge && <Badge label={service.badge} variant="info" />}
              </View>
              <Text style={styles.serviceDesc}>{service.description}</Text>
            </View>
            <Icon name="arrow-forward-ios" size={18} color={Colors.dark.textMuted} />
          </TouchableOpacity>
        ))}
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {padding: Spacing.xxl, paddingBottom: Spacing.huge},
  subtitle: {...Typography.bodyMedium, color: Colors.dark.textSecondary, marginBottom: Spacing.xxl},
  serviceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  serviceIconWrap: {
    width: 60,
    height: 60,
    borderRadius: BorderRadius.md,
    backgroundColor: 'rgba(59,130,246,0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  serviceInfo: {flex: 1, marginLeft: Spacing.lg},
  serviceTitleRow: {flexDirection: 'row', alignItems: 'center', gap: Spacing.sm},
  serviceTitle: {...Typography.titleMedium, color: Colors.dark.text},
  serviceDesc: {...Typography.bodySmall, color: Colors.dark.textSecondary, marginTop: 4},
});
