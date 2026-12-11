import { create } from 'zustand';
import type { User } from '../types/api.ts';
import { getMe, login, logout, register, refresh } from '../services/api.ts';

interface AuthState {
  user: User | null;
  loading: boolean;
  error: string | null;
  hydrated: boolean;

  hydrate: () => Promise<void>;
  login: (identifier: string, password: string) => Promise<void>;
  register: (payload: {
    fullName: string;
    username: string;
    email: string;
    password: string;
    confirmPassword: string;
    acceptTerms: boolean;
  }) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: User | null) => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: false,
  error: null,
  hydrated: false,

  hydrate: async () => {
    try {
      const { user } = await getMe();
      set({ user, hydrated: true });
    } catch {
      // Not logged in
      try {
        const { user } = await refresh();
        set({ user, hydrated: true });
      } catch {
        set({ user: null, hydrated: true });
      }
    }
  },

  login: async (identifier: string, password: string) => {
    set({ loading: true, error: null });
    try {
      const { user } = await login({ identifier, password });
      set({ user, loading: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Login failed';
      set({ error: message, loading: false });
      throw err;
    }
  },

  register: async (payload) => {
    set({ loading: true, error: null });
    try {
      const { user } = await register(payload);
      set({ user, loading: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Registration failed';
      set({ error: message, loading: false });
      throw err;
    }
  },

  logout: async () => {
    set({ loading: true });
    try {
      await logout();
    } catch {
      // Best-effort
    } finally {
      set({ user: null, loading: false, error: null });
    }
  },

  setUser: (user) => set({ user }),
  clearError: () => set({ error: null }),
}));
