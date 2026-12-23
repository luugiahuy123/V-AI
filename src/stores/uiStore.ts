import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemeMode = 'light' | 'dark';

interface UIState {
  theme: ThemeMode;
  workspaceSidebarCollapsed: boolean;
  adminSidebarCollapsed: boolean;
  settingsSidebarCollapsed: boolean;
  mobileDrawerOpen: boolean;
  simulateNetworkError: boolean;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  toggleWorkspaceSidebar: () => void;
  setWorkspaceSidebarCollapsed: (collapsed: boolean) => void;
  toggleAdminSidebar: () => void;
  toggleSettingsSidebar: () => void;
  setMobileDrawerOpen: (open: boolean) => void;
  setSimulateNetworkError: (enabled: boolean) => void;
}

function applyDocumentTheme(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export const useUIStore = create<UIState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      workspaceSidebarCollapsed: false,
      adminSidebarCollapsed: false,
      settingsSidebarCollapsed: false,
      mobileDrawerOpen: false,
      simulateNetworkError: false,
      setTheme: (theme) => {
        applyDocumentTheme(theme);
        set({ theme });
      },
      toggleTheme: () => {
        const next: ThemeMode = get().theme === 'light' ? 'dark' : 'light';
        applyDocumentTheme(next);
        set({ theme: next });
      },
      toggleWorkspaceSidebar: () =>
        set((state) => ({ workspaceSidebarCollapsed: !state.workspaceSidebarCollapsed })),
      setWorkspaceSidebarCollapsed: (collapsed) => set({ workspaceSidebarCollapsed: collapsed }),
      toggleAdminSidebar: () =>
        set((state) => ({ adminSidebarCollapsed: !state.adminSidebarCollapsed })),
      toggleSettingsSidebar: () =>
        set((state) => ({ settingsSidebarCollapsed: !state.settingsSidebarCollapsed })),
      setMobileDrawerOpen: (open) => set({ mobileDrawerOpen: open }),
      setSimulateNetworkError: (enabled) => set({ simulateNetworkError: enabled }),
    }),
    {
      name: 'vai-ui-preferences',
      partialize: (state) => ({
        theme: state.theme,
        workspaceSidebarCollapsed: state.workspaceSidebarCollapsed,
        adminSidebarCollapsed: state.adminSidebarCollapsed,
        settingsSidebarCollapsed: state.settingsSidebarCollapsed,
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.theme) {
          applyDocumentTheme(state.theme);
        }
      },
    },
  ),
);
