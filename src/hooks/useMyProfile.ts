import { useQuery } from '@tanstack/react-query';
import { APP_CONFIG } from '@/lib/config';
import { profileService, type UserProfileMeDto } from '@/services/profileService';
import { useAuthStore } from '@/stores/authStore';

export const MY_PROFILE_QUERY_KEY = 'vai-profile-me' as const;

export const getMyProfileQueryKey = (userId?: string | null) =>
  [MY_PROFILE_QUERY_KEY, userId ?? null] as const;

function syncProfileToAuthStore(profile: UserProfileMeDto): void {
  const state = useAuthStore.getState();
  if (!state.isAuthenticated || !state.user) return;
  if (String(state.user.id) !== String(profile.account.userId)) return;

  const account = profile.account;
  const employee = profile.employee;

  state.updateCurrentUser({
    fullName:
      employee?.fullName?.trim() ||
      account.displayName?.trim() ||
      state.user.fullName,
    employeeCode:
      employee?.employeeCode?.trim() ||
      account.employeeCode?.trim() ||
      state.user.employeeCode,
    email: account.email?.trim() || state.user.email,
    avatar: employee?.avatarUrl?.trim() || undefined,
    activeCompanyId: account.currentCompany?.id ?? state.user.activeCompanyId,
    activeCompanyCode: account.currentCompany?.code ?? state.user.activeCompanyCode,
    activeCompanyName: account.currentCompany?.name ?? state.user.activeCompanyName,
    department: employee?.currentAssignment?.orgUnit?.name?.trim() || '',
    position:
      employee?.currentAssignment?.jobTitle?.name?.trim() ||
      employee?.currentAssignment?.jobPosition?.name?.trim() ||
      '',
    isSystemAdmin: account.isSystemAdmin,
    applicationCode: account.applicationCode ?? state.user.applicationCode,
  });
}

export function useMyProfile() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const userId = useAuthStore((s) => s.user?.id ?? null);

  return useQuery({
    queryKey: getMyProfileQueryKey(userId),
    queryFn: async ({ signal }) => {
      const profile = await profileService.getMyProfile(signal);
      syncProfileToAuthStore(profile);
      return profile;
    },
    enabled: Boolean(isAuthenticated && userId && !APP_CONFIG.useMockApi),
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    retry: false,
  });
}
