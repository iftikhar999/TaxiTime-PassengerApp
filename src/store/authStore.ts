import {create} from 'zustand';

interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  avatar?: string;
  role: string;
  rating?: {average: number; count: number};
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setUser: (user: User) => void;
  setToken: (token: string) => void;
  login: (user: User, token: string) => void;
  logout: () => void;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>(set => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: true,
  setUser: user => set({user}),
  setToken: token => set({token}),
  login: (user, token) => set({user, token, isAuthenticated: true, isLoading: false}),
  logout: () => set({user: null, token: null, isAuthenticated: false, isLoading: false}),
  setLoading: isLoading => set({isLoading}),
}));
