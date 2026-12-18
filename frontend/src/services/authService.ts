import { api, clearCachedCsrfToken, ensureCsrfToken } from './api';
import type {
  ApiSuccess,
  ChangePasswordPayload,
  LoginPayload,
  RegisterPayload,
  RegisterResponseData,
  ResetPasswordPayload,
  SecuritySummary,
  UpdateProfilePayload,
  User,
  UserProfile,
  VerifyEmailPayload,
} from '../types/auth';

export const authService = {
  async initCsrf(): Promise<void> {
    await ensureCsrfToken(false);
  },

  async register(payload: RegisterPayload): Promise<ApiSuccess<RegisterResponseData>> {
    const { data } = await api.post<ApiSuccess<RegisterResponseData>>('/auth/register/', payload);
    return data;
  },

  async verifyEmail(
    payload: VerifyEmailPayload
  ): Promise<ApiSuccess<{ email: string; is_email_verified: boolean }>> {
    const { data } = await api.post<ApiSuccess<{ email: string; is_email_verified: boolean }>>(
      '/auth/verify-email/',
      payload
    );
    return data;
  },

  async resendVerification(
    email: string
  ): Promise<ApiSuccess<{ resend_cooldown_seconds: number }>> {
    const { data } = await api.post<ApiSuccess<{ resend_cooldown_seconds: number }>>(
      '/auth/resend-verification/',
      { email }
    );
    return data;
  },

  async login(payload: LoginPayload): Promise<ApiSuccess<{ user: User }>> {
    const { data } = await api.post<ApiSuccess<{ user: User }>>('/auth/login/', payload);
    // Refresh CSRF token cache because Django rotates it on login.
    clearCachedCsrfToken();
    await ensureCsrfToken(true);
    return data;
  },

  async logout(): Promise<ApiSuccess<null>> {
    const { data } = await api.post<ApiSuccess<null>>('/auth/logout/');
    clearCachedCsrfToken();
    return data;
  },

  async getMe(): Promise<ApiSuccess<{ user: User; security: SecuritySummary }>> {
    const { data } = await api.get<ApiSuccess<{ user: User; security: SecuritySummary }>>(
      '/auth/me/'
    );
    return data;
  },

  async forgotPassword(
    email: string
  ): Promise<ApiSuccess<{ otp_expires_in_seconds: number; resend_cooldown_seconds: number }>> {
    const { data } = await api.post<
      ApiSuccess<{ otp_expires_in_seconds: number; resend_cooldown_seconds: number }>
    >('/auth/password/forgot/', { email });
    return data;
  },

  async resetPassword(payload: ResetPasswordPayload): Promise<ApiSuccess<null>> {
    const { data } = await api.post<ApiSuccess<null>>('/auth/password/reset/', payload);
    clearCachedCsrfToken();
    return data;
  },

  async changePassword(
    payload: ChangePasswordPayload
  ): Promise<ApiSuccess<{ password_updated_at: string; revoked_other_sessions: number }>> {
    const { data } = await api.post<
      ApiSuccess<{ password_updated_at: string; revoked_other_sessions: number }>
    >('/auth/password/change/', payload);
    return data;
  },

  async revokeOtherSessions(): Promise<
    ApiSuccess<{ revoked_sessions: number; active_sessions: number }>
  > {
    const { data } = await api.post<
      ApiSuccess<{ revoked_sessions: number; active_sessions: number }>
    >('/auth/sessions/revoke-others/');
    return data;
  },

  async getProfile(): Promise<ApiSuccess<{ profile: UserProfile; security: SecuritySummary }>> {
    const { data } = await api.get<
      ApiSuccess<{ profile: UserProfile; security: SecuritySummary }>
    >('/profile/');
    return data;
  },

  async updateProfile(
    payload: UpdateProfilePayload
  ): Promise<ApiSuccess<{ profile: UserProfile }>> {
    const { data } = await api.patch<ApiSuccess<{ profile: UserProfile }>>('/profile/', payload);
    return data;
  },
};
