import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { APP_CONFIG } from '@/lib/config';
import { queryClient } from '@/lib/queryClient';
import { tokenStore } from '@/lib/tokenStore';
import { useConversationStore } from './conversationStore';
import type { PermissionCode, UserItem } from '@/types';

export interface PendingOtpSession {
  loginSessionId?: string;
  challengeId?: string;
  requiredSecondFactor?: 'OTP' | 'PASSKEY';
  maskedDestination?: string;
  message?: string;
  expiresAt?: string;
  resendAvailableAt?: string;
  user?: UserItem;
  username: string;
  requestedAt: string;
}

interface AuthState {
  user: UserItem | null;
  sessionToken: string | null;
  isAuthenticated: boolean;
  isAuthInitialized: boolean;
  mustChangePassword: boolean;
  pendingOtpSession: PendingOtpSession | null;

  setAuthInitialized: (initialized: boolean) => void;
  setPendingOtpSession: (session: PendingOtpSession) => void;
  completeAuthLogin: (params: {
    user: UserItem;
    accessToken?: string | null;
    accessTokenExpiresAt?: string | null;
    mustChangePassword?: boolean;
  }) => void;
  // Backward-compatible alias for Mock Mode
  completeOtpLogin: (user: UserItem, sessionToken: string) => void;
  updateCurrentUser: (partial: Partial<UserItem>) => void;
  resetUnauthenticated: () => void;
  logout: () => void;
  hasPermission: (permission: PermissionCode) => boolean;
  canAccessAdmin: () => boolean;
}

// Memory-only storage in Real API Mode so tokens/user credentials are NEVER written to localStorage
const memoryOnlyStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      sessionToken: null,
      isAuthenticated: false,
      isAuthInitialized: APP_CONFIG.useMockApi,
      mustChangePassword: false,
      pendingOtpSession: null,

      setAuthInitialized: (initialized) => set({ isAuthInitialized: initialized }),

      setPendingOtpSession: (session) =>
        set({
          pendingOtpSession: session,
        }),

      completeAuthLogin: ({
        user,
        accessToken = null,
        accessTokenExpiresAt = null,
        mustChangePassword = false,
      }) => {
        try {
          window.sessionStorage.removeItem('vai_explicit_logout');
        } catch {
          // ignore storage errors
        }
        if (get().user?.id !== user.id) {
          queryClient.removeQueries({ queryKey: ['vai-profile-me'] });
          useConversationStore.getState().reset();
        }
        tokenStore.setAccessToken(accessToken, accessTokenExpiresAt);
        set({
          user,
          sessionToken: APP_CONFIG.useMockApi ? accessToken : null,
          isAuthenticated: true,
          isAuthInitialized: true,
          mustChangePassword,
          pendingOtpSession: null,
        });
      },

      completeOtpLogin: (user, sessionToken) => {
        tokenStore.setAccessToken(sessionToken, null);
        set({
          user,
          sessionToken: APP_CONFIG.useMockApi ? sessionToken : null,
          isAuthenticated: true,
          isAuthInitialized: true,
          mustChangePassword: false,
          pendingOtpSession: null,
        });
      },

      updateCurrentUser: (partial) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...partial } : null,
        })),

      resetUnauthenticated: () => {
        tokenStore.clear();
        queryClient.removeQueries({ queryKey: ['vai-profile-me'] });
        useConversationStore.getState().reset();
        set({
          user: null,
          sessionToken: null,
          isAuthenticated: false,
          isAuthInitialized: true,
          mustChangePassword: false,
          pendingOtpSession: null,
        });
      },

      logout: () => {
        try {
          window.sessionStorage.setItem('vai_explicit_logout', '1');
        } catch {
          // ignore storage errors
        }
        tokenStore.clear();
        queryClient.removeQueries({ queryKey: ['vai-profile-me'] });
        useConversationStore.getState().reset();
        set({
          user: null,
          sessionToken: null,
          isAuthenticated: false,
          isAuthInitialized: true,
          mustChangePassword: false,
          pendingOtpSession: null,
        });
      },

      hasPermission: (permission) => {
        const currentUser = get().user;
        if (!currentUser) return false;
        if (currentUser.roleCode === 'SYSTEM_ADMIN') return true;
        return currentUser.permissions.includes(permission);
      },

      canAccessAdmin: () => {
        const currentUser = get().user;
        if (!currentUser) return false;
        return Boolean(
          currentUser.canAccessAdminPortal || currentUser.permissions.includes('ADMIN:ACCESS'),
        );
      },
    }),
    {
      name: APP_CONFIG.useMockApi ? 'vai-auth-mock-storage' : 'vai-auth-real-memory',
      storage: createJSONStorage(() =>
        APP_CONFIG.useMockApi ? window.localStorage : memoryOnlyStorage,
      ),
      partialize: (state) =>
        APP_CONFIG.useMockApi
          ? {
              user: state.user,
              sessionToken: state.sessionToken,
              isAuthenticated: state.isAuthenticated,
              pendingOtpSession: state.pendingOtpSession,
            }
          : {},
    },
  ),
);
