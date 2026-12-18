import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, CheckCircle2 } from 'lucide-react';
import { AuthLayout } from '../layouts/AuthLayout';
import { Input } from '../components/ui/Input';
import { OtpInput } from '../components/ui/OtpInput';
import { PasswordInput } from '../components/ui/PasswordInput';
import { PasswordStrengthMeter } from '../components/ui/PasswordStrengthMeter';
import { Button } from '../components/ui/Button';
import { Alert } from '../components/ui/Alert';
import { authService } from '../services/authService';
import { parseApiError } from '../utils/errors';
import { isValidEmail, validateOtp, validatePassword } from '../utils/validation';

interface ResetLocationState {
  email?: string;
}

interface ResetFormErrors {
  email?: string;
  otp?: string;
  new_password?: string;
  confirm_password?: string;
}

export function ResetPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = (location.state as ResetLocationState | null) || null;

  const [email, setEmail] = useState(state?.email || '');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<ResetFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [resetComplete, setResetComplete] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = (): ResetFormErrors => {
    const next: ResetFormErrors = {};
    if (!email.trim() || !isValidEmail(email)) {
      next.email = 'Enter a valid email address.';
    }
    const otpErr = validateOtp(otp);
    if (otpErr) next.otp = otpErr;

    if (!newPassword) {
      next.new_password = 'New password is required.';
    } else {
      const pwdErr = validatePassword(newPassword);
      if (pwdErr) next.new_password = pwdErr;
    }

    if (!confirmPassword) {
      next.confirm_password = 'Please confirm your new password.';
    } else if (newPassword !== confirmPassword) {
      next.confirm_password = 'Passwords do not match.';
    }
    return next;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting || resetComplete) return;

    setServerError(null);
    const clientErrors = validate();
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);
    try {
      const normalized = email.trim().toLowerCase();
      const response = await authService.resetPassword({
        email: normalized,
        otp: otp.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setResetComplete(true);
      setSuccessMessage(
        response.message || 'Your password has been reset successfully.'
      );
      window.setTimeout(() => {
        navigate('/login', {
          replace: true,
          state: {
            email: normalized,
            resetMessage:
              'Password updated! All previous sessions were signed out. Sign in with your new password.',
          },
        });
      }, 1200);
    } catch (error) {
      const parsed = parseApiError(error, 'Could not reset your password.');
      setErrors(parsed.fieldErrors);
      setServerError(parsed.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      badge="Set New Password"
      title="Reset your password"
      subtitle="Enter your email, the 6-digit reset code from your inbox, and choose a strong new password."
      footer={
        <>
          Need a new reset code?{' '}
          <Link to="/forgot-password" className="font-semibold text-brand-700 hover:text-brand-800">
            Request again
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {serverError && <Alert variant="error">{serverError}</Alert>}
        {successMessage && <Alert variant="success">{successMessage}</Alert>}

        <Input
          label="Email address"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          value={email}
          disabled={resetComplete}
          onChange={(e) => {
            setEmail(e.target.value);
            if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
          }}
          leftIcon={<Mail className="h-4 w-4" />}
          error={errors.email}
          required
        />

        <div className="space-y-2">
          <span className="block text-sm font-medium text-ink-800">
            6-digit reset code
          </span>
          <OtpInput
            idPrefix="reset-otp-digit"
            value={otp}
            onChange={(val) => {
              setOtp(val);
              if (errors.otp) setErrors((prev) => ({ ...prev, otp: undefined }));
            }}
            disabled={resetComplete || isSubmitting}
            error={errors.otp}
          />
        </div>

        <PasswordInput
          label="New password"
          name="new_password"
          autoComplete="new-password"
          placeholder="Choose a new strong password"
          value={newPassword}
          disabled={resetComplete}
          onChange={(e) => {
            setNewPassword(e.target.value);
            if (errors.new_password) {
              setErrors((prev) => ({ ...prev, new_password: undefined }));
            }
          }}
          error={errors.new_password}
          required
        />

        <PasswordStrengthMeter password={newPassword} />

        <PasswordInput
          label="Confirm new password"
          name="confirm_password"
          autoComplete="new-password"
          placeholder="Re-enter your new password"
          value={confirmPassword}
          disabled={resetComplete}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (errors.confirm_password) {
              setErrors((prev) => ({ ...prev, confirm_password: undefined }));
            }
          }}
          error={errors.confirm_password}
          required
        />

        {resetComplete ? (
          <Link to="/login" state={{ email: email.trim().toLowerCase() }}>
            <Button fullWidth size="lg" leftIcon={<CheckCircle2 className="h-4 w-4" />}>
              Sign in with new password
            </Button>
          </Link>
        ) : (
          <Button
            type="submit"
            fullWidth
            size="lg"
            isLoading={isSubmitting}
            loadingText="Updating password…"
          >
            Reset password
          </Button>
        )}
      </form>
    </AuthLayout>
  );
}
