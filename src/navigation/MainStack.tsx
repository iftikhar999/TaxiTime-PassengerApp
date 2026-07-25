import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {Colors, Typography} from '../theme';

// Tab screens
import {HomeScreen} from '../screens/home/HomeScreen';
import {RideHistoryScreen} from '../screens/history/RideHistoryScreen';
import {NotificationsScreen} from '../screens/notifications/NotificationsScreen';
import {ProfileScreen} from '../screens/profile/ProfileScreen';

// Booking screens
import {DestinationSearchScreen} from '../screens/booking/DestinationSearchScreen';
import {LocationPickerScreen} from '../screens/booking/LocationPickerScreen';
import {MultiStopEditorScreen} from '../screens/booking/MultiStopEditorScreen';
import {RideRequirementsScreen} from '../screens/booking/RideRequirementsScreen';
import {CompanyComparisonScreen} from '../screens/booking/CompanyComparisonScreen';
import {BookingConfirmationScreen} from '../screens/booking/BookingConfirmationScreen';
import {SearchingDriverScreen} from '../screens/booking/SearchingDriverScreen';
import {DriverAssignedScreen} from '../screens/booking/DriverAssignedScreen';
import {DriverArrivedScreen} from '../screens/booking/DriverArrivedScreen';

// Ride screens
import {RideInProgressScreen} from '../screens/ride/RideInProgressScreen';
import {MultiStopRideScreen} from '../screens/ride/MultiStopRideScreen';
import {ApproachingDestScreen} from '../screens/ride/ApproachingDestScreen';
import {SafetyScreen} from '../screens/ride/SafetyScreen';

// Completion screens
import {RideCompletedScreen} from '../screens/completion/RideCompletedScreen';
import {RateDriverScreen} from '../screens/completion/RateDriverScreen';
import {TipDriverScreen} from '../screens/completion/TipDriverScreen';

// History
import {RideDetailScreen} from '../screens/history/RideDetailScreen';
import {ScheduledRidesScreen} from '../screens/history/ScheduledRidesScreen';

// Payments
import {PaymentMethodsScreen} from '../screens/payments/PaymentMethodsScreen';
import {AddCardScreen} from '../screens/payments/AddCardScreen';
import {WalletScreen} from '../screens/payments/WalletScreen';
import {PromoCodesScreen} from '../screens/payments/PromoCodesScreen';

// Profile
import {SavedPlacesScreen} from '../screens/profile/SavedPlacesScreen';
import {SettingsScreen} from '../screens/profile/SettingsScreen';
import {HelpSupportScreen} from '../screens/profile/HelpSupportScreen';
import {EmergencyContactsScreen} from '../screens/profile/EmergencyContactsScreen';

// Chat
import {DriverChatScreen} from '../screens/messaging/DriverChatScreen';
import {SupportChatScreen} from '../screens/messaging/SupportChatScreen';

// Delivery
import {ServiceTypeSelectorScreen} from '../screens/delivery/ServiceTypeSelectorScreen';
import {DeliveryBookingScreen} from '../screens/delivery/DeliveryBookingScreen';
import {CourierBookingScreen} from '../screens/delivery/CourierBookingScreen';

// Food / restaurants — passenger flow: browse merchants, view menu,
// build a cart, and check out (uses LocationPicker for the delivery
// address, just like taxi/courier).
import {FoodMerchantsScreen} from '../screens/food/FoodMerchantsScreen';
import {RestaurantDetailScreen} from '../screens/food/RestaurantDetailScreen';
import {FoodCartScreen} from '../screens/food/FoodCartScreen';
import {FoodCheckoutScreen} from '../screens/food/FoodCheckoutScreen';
import {FoodOrderTrackingScreen} from '../screens/food/FoodOrderTrackingScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const tabIcons: Record<string, string> = {
  Home: 'home',
  Activity: 'access-time',
  Messages: 'chat-bubble-outline',
  Account: 'person-outline',
};

const MainTabs = () => (
  <Tab.Navigator
    screenOptions={({route}) => ({
      headerShown: false,
      tabBarIcon: ({color, size}) => (
        <Icon name={tabIcons[route.name] || 'circle'} size={size} color={color} />
      ),
      tabBarActiveTintColor: Colors.dark.primary,
      tabBarInactiveTintColor: Colors.dark.textMuted,
      tabBarStyle: {
        backgroundColor: Colors.dark.tabBar,
        borderTopColor: Colors.dark.tabBarBorder,
        borderTopWidth: 1,
        height: 60,
        paddingBottom: 8,
        paddingTop: 6,
      },
      tabBarLabelStyle: {
        ...Typography.labelSmall,
        marginTop: -2,
      },
    })}>
    <Tab.Screen name="Home" component={HomeScreen} />
    <Tab.Screen name="Activity" component={RideHistoryScreen} />
    <Tab.Screen name="Messages" component={NotificationsScreen} />
    <Tab.Screen name="Account" component={ProfileScreen} />
  </Tab.Navigator>
);

export const MainStack = () => (
  <Stack.Navigator screenOptions={{headerShown: false}}>
    <Stack.Screen name="MainTabs" component={MainTabs} />

    {/* Booking flow */}
    <Stack.Screen name="DestinationSearch" component={DestinationSearchScreen} />
    <Stack.Screen name="LocationPicker" component={LocationPickerScreen} />
    <Stack.Screen name="MultiStopEditor" component={MultiStopEditorScreen} />
    <Stack.Screen name="RideRequirements" component={RideRequirementsScreen} />
    <Stack.Screen name="CompanyComparison" component={CompanyComparisonScreen} />
    <Stack.Screen name="BookingConfirmation" component={BookingConfirmationScreen} />
    <Stack.Screen name="SearchingDriver" component={SearchingDriverScreen} />
    <Stack.Screen name="DriverAssigned" component={DriverAssignedScreen} />
    <Stack.Screen name="DriverArrived" component={DriverArrivedScreen} />

    {/* Active ride */}
    <Stack.Screen name="RideInProgress" component={RideInProgressScreen} />
    <Stack.Screen name="MultiStopRide" component={MultiStopRideScreen} />
    <Stack.Screen name="ApproachingDest" component={ApproachingDestScreen} />
    <Stack.Screen name="SafetyScreen" component={SafetyScreen} />

    {/* Completion */}
    <Stack.Screen name="RideCompleted" component={RideCompletedScreen} />
    <Stack.Screen name="RateDriver" component={RateDriverScreen} />
    <Stack.Screen name="TipDriver" component={TipDriverScreen} />

    {/* History details */}
    <Stack.Screen name="RideDetail" component={RideDetailScreen} />
    <Stack.Screen name="ScheduledRides" component={ScheduledRidesScreen} />

    {/* Payments */}
    <Stack.Screen name="PaymentMethods" component={PaymentMethodsScreen} />
    <Stack.Screen name="AddCard" component={AddCardScreen} />
    <Stack.Screen name="Wallet" component={WalletScreen} />
    <Stack.Screen name="PromoCodes" component={PromoCodesScreen} />

    {/* Profile sub-screens */}
    <Stack.Screen name="SavedPlaces" component={SavedPlacesScreen} />
    <Stack.Screen name="Settings" component={SettingsScreen} />
    <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
    <Stack.Screen name="EmergencyContacts" component={EmergencyContactsScreen} />

    {/* Chat */}
    <Stack.Screen name="DriverChat" component={DriverChatScreen} />
    <Stack.Screen name="SupportChat" component={SupportChatScreen} />

    {/* Delivery */}
    <Stack.Screen name="ServiceTypeSelector" component={ServiceTypeSelectorScreen} />
    <Stack.Screen name="DeliveryBooking" component={DeliveryBookingScreen} />
    <Stack.Screen name="CourierBooking" component={CourierBookingScreen} />
    <Stack.Screen name="FoodMerchants"     component={FoodMerchantsScreen} />
    <Stack.Screen name="RestaurantDetail"  component={RestaurantDetailScreen} />
    <Stack.Screen name="FoodCart"          component={FoodCartScreen} />
    <Stack.Screen name="FoodCheckout"      component={FoodCheckoutScreen} />
    <Stack.Screen name="FoodOrderTracking" component={FoodOrderTrackingScreen} />

    {/* Notifications (from push) */}
    <Stack.Screen name="Notifications" component={NotificationsScreen} />
  </Stack.Navigator>
);
