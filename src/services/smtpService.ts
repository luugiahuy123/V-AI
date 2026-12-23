import { httpClient } from '@/lib/axios';

export interface SmtpSettingsDto {
  enabled: boolean;
  host: string;
  port: number;
  useTls: boolean;
  username: string;
  hasPassword: boolean;
  passwordMasked?: string | null;
  senderName: string;
  senderEmail: string;
  timeoutSeconds: number;
  activeSource: 'Database' | 'AppSettings' | 'NotConfigured' | string;
  isEffectiveConfigured: boolean;
  updatedAt?: string | null;
}

export interface UpdateSmtpSettingsRequest {
  enabled: boolean;
  host: string;
  port: number;
  useTls: boolean;
  username: string;
  password?: string;
  clearPassword?: boolean;
  senderName: string;
  senderEmail: string;
  timeoutSeconds: number;
}

export interface TestSmtpRequest {
  recipientEmail: string;
  recipientName?: string;
}

export interface TestSmtpResultDto {
  success: boolean;
  message: string;
  effectiveHost: string;
  effectivePort: number;
  effectiveSenderEmail: string;
  activeSource: string;
  elapsedMs: number;
}

export const smtpService = {
  async getSettings(): Promise<SmtpSettingsDto> {
    const { data } = await httpClient.get<SmtpSettingsDto>('/settings/smtp');
    return data;
  },

  async saveSettings(payload: UpdateSmtpSettingsRequest): Promise<SmtpSettingsDto> {
    const { data } = await httpClient.put<SmtpSettingsDto>('/settings/smtp', payload);
    return data;
  },

  async sendTestEmail(payload: TestSmtpRequest): Promise<TestSmtpResultDto> {
    const { data } = await httpClient.post<TestSmtpResultDto>('/settings/smtp/test', payload);
    return data;
  },
};
