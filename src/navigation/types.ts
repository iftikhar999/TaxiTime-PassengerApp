export type AuthStackParamList = {
  Splash: undefined;
  Welcome: undefined;
  Login: undefined;
  Register: undefined;
};

export type MainTabParamList = {
  Home: undefined;
  Activity: undefined;
  Messages: undefined;
  Account: undefined;
};

export type RootStackParamList = {
  MainTabs: undefined;
  // Booking
  DestinationSearch: undefined;
  MultiStopEditor: undefined;
  RideRequirements: {pickup: any; dropoff: any; stops?: any[]};
  CompanyComparison: {pickup: any; dropoff: any; stops?: any[]; requirements?: any};
  BookingConfirmation: {company: any; pickup: any; dropoff: any; vehicleType: string; fare: number; estimate?: any};
  SearchingDriver: {jobId: string; job?: any};
  DriverAssigned: {job: any; driver: any; vehicle?: any};
  DriverArrived: {job: any; driver: any; vehicle?: any};
  // Ride
  RideInProgress: {job: any; driver: any};
  MultiStopRide: {job: any; driver: any};
  ApproachingDest: {job: any; driver: any};
  SafetyScreen: {job: any; driver: any};
  RideCompleted: {job: any; payment: any};
  RateDriver: {job: any; driver: any};
  TipDriver: {job: any; driver: any; rating: number};
  // History
  RideDetail: {rideId: string};
  ScheduledRides: undefined;
  // Payments
  PaymentMethods: undefined;
  AddCard: undefined;
  Wallet: undefined;
  PromoCodes: undefined;
  // Profile
  SavedPlaces: undefined;
  Settings: undefined;
  HelpSupport: undefined;
  // Chat
  DriverChat: {jobId: string; driver: any};
  SupportChat: {jobId?: string};
  // Delivery
  ServiceTypeSelector: undefined;
  DeliveryBooking: undefined;
  CourierBooking: undefined;
  // Notifications
  Notifications: undefined;
};
