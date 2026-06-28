import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import api from '../api/axiosInstance';
import { connectSocket, disconnectSocket } from '../api/socket';

/**
 * Global Auth Store (Zustand + localStorage persistence)
 * Manages user session, role-based state, and socket connection lifecycle.
 */
const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isLoading: false,
      error: null,

      // SRS-10, SRS-11: Login and connect socket
      login: async (email, password) => {
        set({ isLoading: true, error: null });
        try {
          const res = await api.post('/auth/login', { email, password });
          const { token, data } = res.data;
          localStorage.setItem('cda_token', token);
          connectSocket(data.user._id);
          set({ user: data.user, token, isLoading: false });
          return data.user.role; // for redirect logic
        } catch (err) {
          set({ error: err.response?.data?.message || 'Login failed', isLoading: false });
          throw err;
        }
      },

      // SRS-1–4: Register
      register: async (formData) => {
        set({ isLoading: true, error: null });
        try {
          const res = await api.post('/auth/register', formData);
          set({ isLoading: false });
          return res.data.message;
        } catch (err) {
          set({ error: err.response?.data?.message || 'Registration failed', isLoading: false });
          throw err;
        }
      },

      // SRS-13: Logout
      logout: async () => {
        try { await api.post('/auth/logout'); } catch (_) {}
        localStorage.removeItem('cda_token');
        disconnectSocket();
        set({ user: null, token: null });
      },

      // SRS-15: Update persisted user fields after profile PATCH
      updateUser: (updatedUser) => set((state) => ({
        user: { ...state.user, ...updatedUser },
      })),

      clearError: () => set({ error: null }),
    }),
    {
      name: 'cda-auth-storage',
      partialize: (state) => ({ user: state.user, token: state.token }),
    }
  )
);

export default useAuthStore;
