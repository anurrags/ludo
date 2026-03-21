import { create } from 'zustand';
import api from '../api/axios';

interface User {
  _id: string;
  username: string;
  email: string;
  pfp?: string;
  gamesPlayed: number;
  gamesWon: number;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (userData: any) => Promise<void>;
  register: (userData: any) => Promise<void>;
  logout: () => void;
  checkAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem('token'),
  isAuthenticated: !!localStorage.getItem('token'),
  isLoading: false,

  login: async (userData) => {
    set({ isLoading: true });
    try {
      const res = await api.post('/auth/login', userData);
      localStorage.setItem('token', res.data.token);
      set({ 
        user: res.data, 
        token: res.data.token, 
        isAuthenticated: true, 
        isLoading: false 
      });
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  register: async (userData) => {
    set({ isLoading: true });
    try {
      const res = await api.post('/auth/register', userData);
      localStorage.setItem('token', res.data.token);
      set({ 
        user: res.data, 
        token: res.data.token, 
        isAuthenticated: true, 
        isLoading: false 
      });
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  logout: () => {
    localStorage.removeItem('token');
    set({ user: null, token: null, isAuthenticated: false });
  },

  checkAuth: async () => {
      const token = localStorage.getItem('token');
      if(!token) return;
      
      try {
          const res = await api.get('/auth/me');
          set({ user: res.data, isAuthenticated: true });
      } catch (e) {
          localStorage.removeItem('token');
          set({ user: null, token: null, isAuthenticated: false });
      }
  }
}));
