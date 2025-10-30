import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { useAuth } from '../context/AuthContext'; // Assuming you have an AuthContext

import SplashScreen from '../screens/SplashScreen';
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import MainTabNavigator from './MainTabNavigator';
import BookRideScreen from '../screens/BookRideScreen';
import RideTrackingScreen from '../screens/RideTrackingScreen';
import RideDetailsScreen from '../screens/RideDetailsScreen';
import CompanyComparisonScreen from '../screens/CompanyComparisonScreen';

const Stack = createStackNavigator();

const AppNavigator = () => {
  const { user } = useAuth(); // Use a hook to get user's auth state

  return (
    <NavigationContainer>
      <Stack.Navigator 
        initialRouteName="Splash"
        screenOptions={{ headerShown: false }}
      >
        {user ? (
          <>
            <Stack.Screen name="Main" component={MainTabNavigator} />
            <Stack.Screen name="BookRide" component={BookRideScreen} />
            <Stack.Screen name="CompanyComparison" component={CompanyComparisonScreen} />
            <Stack.Screen name="RideTracking" component={RideTrackingScreen} />
            <Stack.Screen name="RideDetails" component={RideDetailsScreen} />
          </>
        ) : (
          <>
            <Stack.Screen name="Splash" component={SplashScreen} />
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;
