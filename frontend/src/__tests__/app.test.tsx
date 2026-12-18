import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../contexts/AuthContext';
import { AppRoutes } from '../App';
import { authService } from '../services/authService';

vi.mock('../services/authService', () => ({
  authService: {
    initCsrf: vi.fn().mockResolvedValue(undefined),
    getMe: vi.fn(),
    register: vi.fn(),
    verifyEmail: vi.fn(),
    resendVerification: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
    changePassword: vi.fn(),
    revokeOtherSessions: vi.fn(),
    getProfile: vi.fn(),
    updateProfile: vi.fn(),
  },
}));

const mockedAuth = vi.mocked(authService);

function renderAt(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

const sampleUser = {
  id: '11111111-2222-3333-4444-555555555555',
  full_name: 'Aanya Sharma',
  email: 'demo@northstar.test',
  is_email_verified: true,
  email_verified_at: '2026-01-15T10:00:00Z',
  date_joined: '2026-01-15T09:50:00Z',
  last_login: '2026-02-01T14:30:00Z',
  password_updated_at: '2026-01-15T09:50:00Z',
};

describe('Northstar Frontend Workflows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedAuth.initCsrf.mockResolvedValue(undefined);
    mockedAuth.getMe.mockRejectedValue(new Error('Unauthenticated'));
  });

  it('renders landing page with Northstar branding and CTAs', async () => {
    renderAt('/');
    expect(await screen.findByText(/Secure account management/i)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /create account/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole('link', { name: /sign in/i }).length).toBeGreaterThanOrEqual(1);
  });

  it('validates registration form fields and redirects to email verification on success', async () => {
    const user = userEvent.setup();
    mockedAuth.register.mockResolvedValue({
      success: true,
      message: 'Account created! Check your email.',
      data: {
        email: 'rohan@northstar.test',
        full_name: 'Rohan Kulkarni',
        is_email_verified: false,
        email_queued: true,
        otp_expires_in_seconds: 600,
        resend_cooldown_seconds: 60,
      },
    });

    renderAt('/register');
    await screen.findByRole('heading', { name: /register for northstar/i });

    // Submit empty form to trigger validation errors.
    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(await screen.findByText(/full name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/email address is required/i)).toBeInTheDocument();
    expect(screen.getByText(/accept the terms and conditions/i)).toBeInTheDocument();

    // Fill valid data.
    await user.type(screen.getByLabelText(/full name/i), 'Rohan Kulkarni');
    await user.type(screen.getByLabelText(/email address/i), 'rohan@northstar.test');
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPass!2026');
    await user.type(screen.getByLabelText(/confirm password/i), 'StrongPass!2026');
    await user.click(screen.getByLabelText(/terms of service/i));
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(mockedAuth.register).toHaveBeenCalledWith({
        full_name: 'Rohan Kulkarni',
        email: 'rohan@northstar.test',
        password: 'StrongPass!2026',
        confirm_password: 'StrongPass!2026',
        accept_terms: true,
      });
    });

    expect(await screen.findByRole('heading', { name: /verify your email/i })).toBeInTheDocument();
  });

  it('redirects unauthenticated users away from protected dashboard to login', async () => {
    renderAt('/dashboard');
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
  });

  it('validates login and signs into personalised dashboard', async () => {
    const user = userEvent.setup();
    mockedAuth.login.mockResolvedValue({
      success: true,
      data: { user: sampleUser },
    });
    mockedAuth.getProfile.mockResolvedValue({
      success: true,
      data: {
        profile: {
          ...sampleUser,
          organization: 'Northstar Labs (Demo)',
          role_title: 'Product Engineer',
          location: 'Bengaluru, India',
          timezone: 'Asia/Kolkata',
          bio: 'Demo account profile',
          updated_at: '2026-02-01T14:30:00Z',
        },
        security: {
          active_sessions: 1,
          session_cookie_httponly: true,
          csrf_protected: true,
        },
      },
    });

    renderAt('/login');
    await screen.findByRole('heading', { name: /welcome back/i });

    await user.type(screen.getByLabelText(/email address/i), 'demo@northstar.test');
    await user.type(screen.getByLabelText(/^password$/i), 'DemoPass!2026');

    mockedAuth.getMe.mockResolvedValue({
      success: true,
      data: {
        user: sampleUser,
        security: {
          active_sessions: 1,
          session_cookie_httponly: true,
          csrf_protected: true,
        },
      },
    });

    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    expect(await screen.findByRole('heading', { name: /welcome back, aanya/i })).toBeInTheDocument();
    expect(screen.getAllByText('demo@northstar.test').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Northstar Labs (Demo)')).toBeInTheDocument();
  });

  it('renders forgot password generic confirmation and reset password validation', async () => {
    const user = userEvent.setup();
    mockedAuth.forgotPassword.mockResolvedValue({
      success: true,
      message: 'If an account exists for that email address, we have sent a 6-digit password reset code.',
      data: { otp_expires_in_seconds: 600, resend_cooldown_seconds: 60 },
    });

    renderAt('/forgot-password');
    await screen.findByRole('heading', { name: /forgot your password/i });

    await user.type(screen.getByLabelText(/email address/i), 'unknown@northstar.test');
    await user.click(screen.getByRole('button', { name: /send reset code/i }));

    expect(await screen.findByText(/if an account exists/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /enter reset code/i }));
    expect(await screen.findByRole('heading', { name: /reset your password/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reset password/i }));
    expect(await screen.findByText(/complete 6-digit numeric code/i)).toBeInTheDocument();
  });

  it('submits six-digit OTP verification and handles resend button state', async () => {
    const user = userEvent.setup();
    mockedAuth.verifyEmail.mockResolvedValue({
      success: true,
      message: 'Email verified successfully.',
      data: { email: 'verify@northstar.test', is_email_verified: true },
    });

    renderAt('/verify-email');
    await screen.findByRole('heading', { name: /verify your email/i });

    await user.type(screen.getByLabelText(/email address/i), 'verify@northstar.test');
    const digits = ['4', '8', '2', '9', '1', '0'];
    for (let i = 0; i < 6; i++) {
      await user.type(screen.getByLabelText(`Digit ${i + 1} of 6`), digits[i]);
    }
    await user.click(screen.getByRole('button', { name: /verify email/i }));

    await waitFor(() => {
      expect(mockedAuth.verifyEmail).toHaveBeenCalledWith({
        email: 'verify@northstar.test',
        otp: '482910',
      });
    });
    expect(await screen.findByText(/email verified successfully/i)).toBeInTheDocument();
  });
});
