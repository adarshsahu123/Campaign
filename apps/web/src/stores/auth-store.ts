'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: string;
  createdAt?: string;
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
  updateTokens: (tokens: { accessToken: string; refreshToken: string }) => void;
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
          hasHydrated: true, // Mark as hydrated when setting auth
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
      updateTokens: (tokens) => {
        if (typeof window !== 'undefined') {
          localStorage.setItem('accessToken', tokens.accessToken);
          localStorage.setItem('refreshToken', tokens.refreshToken);
        }
        set({
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
        });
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
        // After rehydration, check localStorage for tokens and fix inconsistencies
        if (state && typeof window !== 'undefined') {
          const accessToken = localStorage.getItem('accessToken');
          const refreshToken = localStorage.getItem('refreshToken');
          
          // Cleanup: If we have tokens but no user, or vice versa, clear everything
          // This prevents corrupted state from causing infinite loading
          if (accessToken && !state.user) {
            console.warn('[Auth Store] Found tokens but no user - clearing corrupted state');
            localStorage.removeItem('accessToken');
            localStorage.removeItem('refreshToken');
            localStorage.removeItem('viziqo-auth');
            state.isAuthenticated = false;
            state.accessToken = null;
            state.refreshToken = null;
            state.user = null;
            state.tenant = null;
            state.workspace = null;
          } else if (accessToken && state.user) {
            // Valid state: tokens and user both exist
            state.isAuthenticated = true;
            state.accessToken = accessToken;
            state.refreshToken = refreshToken;
          } else if (!accessToken && state.user) {
            // Cleanup: User exists but no tokens - clear user data
            console.warn('[Auth Store] Found user but no tokens - clearing corrupted state');
            state.isAuthenticated = false;
            state.user = null;
            state.tenant = null;
            state.workspace = null;
          }
          
          // Always mark as hydrated after cleanup
          state.hasHydrated = true;

          // Listen for token refresh events and update store
          if (typeof window !== 'undefined') {
            const handleTokenRefresh = (event: Event) => {
              const customEvent = event as CustomEvent<{ accessToken: string; refreshToken: string }>;
              const { accessToken: newAccessToken, refreshToken: newRefreshToken } = customEvent.detail;
              // Use the store's updateTokens method
              const currentStore = useAuthStore.getState();
              if (currentStore && typeof currentStore.updateTokens === 'function') {
                currentStore.updateTokens({
                  accessToken: newAccessToken,
                  refreshToken: newRefreshToken,
                });
              } else if (state) {
                // Fallback: update state directly
                state.accessToken = newAccessToken;
                state.refreshToken = newRefreshToken;
              }
            };

            window.addEventListener('auth:token-refreshed', handleTokenRefresh);
          }
        }
      },
    }
  )
);


