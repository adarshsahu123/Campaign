'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: string;
}

interface Tenant {
  id: string;
  name: string;
  plan: string;
  trialEndAt?: string;
}

interface Workspace {
  id: string;
  name: string;
}

interface AuthState {
  user: User | null;
  tenant: Tenant | null;
  workspace: Workspace | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  hasHydrated: boolean;
  
  // Actions
  setAuth: (data: {
    user: User;
    tenant: Tenant;
    workspace: Workspace | null;
    tokens: { accessToken: string; refreshToken: string };
  }) => void;
  logout: () => void;
  setLoading: (loading: boolean) => void;
  setHasHydrated: (state: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      tenant: null,
      workspace: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,
      hasHydrated: false,

      setAuth: (data) => {
        // Store tokens in localStorage FIRST to ensure they're available immediately
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('accessToken', data.tokens.accessToken);
            localStorage.setItem('refreshToken', data.tokens.refreshToken);
          } catch (error) {
            console.error('[Auth Store] Failed to store tokens:', error);
          }
        }

        set({
          user: data.user,
          tenant: data.tenant,
          workspace: data.workspace,
          accessToken: data.tokens.accessToken,
          refreshToken: data.tokens.refreshToken,
          isAuthenticated: true,
          isLoading: false,
        });
      },

      logout: () => {
        if (typeof window !== 'undefined') {
          // Clear all auth-related localStorage items
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('viziqo-auth');
        }

        set({
          user: null,
          tenant: null,
          workspace: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
          isLoading: false,
        });
      },

      setLoading: (loading) => set({ isLoading: loading }),
      setHasHydrated: (state) => {
        set({ hasHydrated: state });
        // After hydration, check if we have tokens to determine auth state
        if (state && typeof window !== 'undefined') {
          const accessToken = localStorage.getItem('accessToken');
          const currentState = get();
          // If we have a token but isAuthenticated is false, sync it
          if (accessToken && !currentState.isAuthenticated && currentState.user) {
            set({ isAuthenticated: true });
          }
        }
      },
    }),
    {
      name: 'viziqo-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        tenant: state.tenant,
        workspace: state.workspace,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        // After rehydration, check localStorage for tokens
        if (state && typeof window !== 'undefined') {
          const accessToken = localStorage.getItem('accessToken');
          const refreshToken = localStorage.getItem('refreshToken');
          
          if (accessToken && state.user) {
            state.isAuthenticated = true;
            state.accessToken = accessToken;
            state.refreshToken = refreshToken;
          } else if (accessToken) {
            // If we have a token but no user, sync token to state
            state.accessToken = accessToken;
            state.refreshToken = refreshToken;
          }
          state.hasHydrated = true;
        }
      },
    }
  )
);

