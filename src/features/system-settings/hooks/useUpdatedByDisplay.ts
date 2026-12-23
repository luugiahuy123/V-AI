import { useQuery } from '@tanstack/react-query';
import { aiUsageService } from '@/services/aiUsageService';
import { useAuthStore } from '@/stores/authStore';

export interface UseUpdatedByDisplayParams {
  employeeCode?: string | null;
  employeeName?: string | null;
}

export interface UpdatedByDisplayResult {
  fullName: string | null;
  employeeCode: string | null;
  displayText: string;
}

export function useUpdatedByDisplay({
  employeeCode,
  employeeName,
}: UseUpdatedByDisplayParams): UpdatedByDisplayResult {
  const currentUser = useAuthStore((s) => s.user);

  const normalizedCode = employeeCode?.trim() || null;
  const directName = employeeName?.trim() || null;

  const currentUserCode = currentUser?.employeeCode?.trim() || null;
  const currentUserMatches =
    Boolean(normalizedCode && currentUserCode) &&
    normalizedCode!.toLowerCase() === currentUserCode!.toLowerCase();
  const currentUserFullName = currentUserMatches ? currentUser?.fullName?.trim() || null : null;

  const needsLookup = Boolean(normalizedCode && !directName && !currentUserFullName);

  const lookupQuery = useQuery({
    queryKey: ['ai-employee-name-lookup', normalizedCode],
    queryFn: async () => {
      const res = await aiUsageService.getEmployees({
        employeeCode: normalizedCode!,
        page: 1,
        pageSize: 5,
      });
      const matched = res.items.find(
        (item) => item.employeeCode?.trim().toLowerCase() === normalizedCode!.toLowerCase(),
      );
      return matched?.employeeFullName?.trim() || null;
    },
    enabled: needsLookup,
    staleTime: 10 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const fullName = directName || currentUserFullName || lookupQuery.data || null;

  let displayText = '—';
  if (fullName && normalizedCode) {
    displayText = `${fullName} (${normalizedCode})`;
  } else if (fullName) {
    displayText = fullName;
  } else if (normalizedCode) {
    displayText = normalizedCode;
  }

  return {
    fullName,
    employeeCode: normalizedCode,
    displayText,
  };
}
