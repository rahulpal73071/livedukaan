import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface User {
  id: string; username: string; email: string; first_name: string; last_name: string;
  full_name: string; role: string; status: string; farm: string | null; farm_name: string | null;
  phone: string; profile_photo: string | null;
}

interface AuthState {
  user: User | null; accessToken: string | null; refreshToken: string | null; isAuthenticated: boolean;
  setAuth: (user: User, access: string, refresh: string) => void;
  clearAuth: () => void; updateUser: (user: Partial<User>) => void;
}

export const useAuthStore = create<AuthState>()(
  persist((set) => ({
    user: null, accessToken: null, refreshToken: null, isAuthenticated: false,
    setAuth: (user, access, refresh) => {
      localStorage.setItem('access_token', access);
      localStorage.setItem('refresh_token', refresh);
      set({ user, accessToken: access, refreshToken: refresh, isAuthenticated: true });
    },
    clearAuth: () => {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false });
    },
    updateUser: (data) => set((state) => ({ user: state.user ? { ...state.user, ...data } : null })),
  }), { name: 'auth-storage', partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }) })
);
