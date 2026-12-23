import { vaiHttpClient } from '@/lib/axios';

export type EmployeeProfileStatus =
  | 'AVAILABLE'
  | 'NOT_FOUND'
  | 'UNAVAILABLE'
  | 'TIMEOUT'
  | 'INVALID_RESPONSE';

export interface ProfileRefDto {
  id: number;
  code?: string | null;
  name?: string | null;
}

export interface ProfileAccountDto {
  userId: number;
  displayName?: string | null;
  email?: string | null;
  employeeCode?: string | null;
  isSystemAdmin: boolean;
  applicationCode?: string | null;
  currentCompany?: ProfileRefDto | null;
}

export interface ProfileCurrentAssignmentDto {
  orgUnit?: ProfileRefDto | null;
  jobTitle?: ProfileRefDto | null;
  jobPosition?: ProfileRefDto | null;
  effectiveDate?: string | null;
}

export interface ProfileEmployeeDto {
  employeeId: number;
  employeeCode?: string | null;
  fullName?: string | null;
  companyEmail?: string | null;
  avatarUrl?: string | null;
  company?: ProfileRefDto | null;
  currentAssignment?: ProfileCurrentAssignmentDto | null;
}

export interface UserProfileMeDto {
  account: ProfileAccountDto;
  employee: ProfileEmployeeDto | null;
  employeeProfileStatus: EmployeeProfileStatus | string;
  employeeProfileMessage?: string | null;
}

export const profileService = {
  async getMyProfile(signal?: AbortSignal): Promise<UserProfileMeDto> {
    const { data } = await vaiHttpClient.get<UserProfileMeDto>('/profile/me', {
      signal,
    });
    return data;
  },
};
