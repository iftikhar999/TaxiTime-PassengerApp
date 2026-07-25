import React from 'react';
import {useAuthStore} from '../store/authStore';
import {AuthStack} from './AuthStack';
import {MainStack} from './MainStack';

export const RootNavigator = () => {
  const isAuthenticated = useAuthStore(s => s.isAuthenticated);
  return isAuthenticated ? <MainStack /> : <AuthStack />;
};
