export interface User {
  id: string;
  full_name: string;
  email: string;
  is_email_verified: boolean;
  email_verified_at: string | null;
  date_joined: string;
  last_login: string | null;
  password_updated_at: string;
}

export interface SecuritySummary {
  active_sessions: number;
  session_cookie_httponly: boolean;
  csrf_protected: boolean;
  session_backend?: string;
  otp_protection?: string;
}

export interface UserProfile extends User {
  organization: string;
  role_title: string;
  location: string;
  timezone: string;
  bio: string;
  updated_at: string;
}

export interface ApiSuccess<T> {
  success: true;
  message?: string;
  data: T;
}

export interface ApiErrorBody {
  success: false;
  code: string;
  message: string;
  errors?: Record<string, string[]>;
  retry_after?: number;
  attempts_remaining?: number;
  data?: {
    email?: string;
  };
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
  confirm_password: string;
  accept_terms: boolean;
}

export interface RegisterResponseData {
  email: string;
  full_name: string;
  is_email_verified: boolean;
  email_queued: boolean;
  otp_expires_in_seconds: number;
  resend_cooldown_seconds: number;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface VerifyEmailPayload {
  email: string;
  otp: string;
}

export interface ResetPasswordPayload {
  email: string;
  otp: string;
  new_password: string;
  confirm_password: string;
}

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
  confirm_password: string;
}

export interface UpdateProfilePayload {
  full_name?: string;
  organization?: string;
  role_title?: string;
  location?: string;
  timezone?: string;
  bio?: string;
}
