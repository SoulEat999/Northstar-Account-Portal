import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, RefreshCw, CheckCircle2 } from 'lucide-react';
import { AuthLayout } from '../layouts/AuthLayout';
import { Input } from '../components/ui/Input';
import { OtpInput } from '../components/ui/OtpInput';
import { Button } from '../components/ui/Button';
import { Alert } from '../components/ui/Alert';
import { useCooldown } from '../hooks/useCooldown';
import { authService } from '../services/authService';
import { parseApiError } from '../utils/errors';
import { isValidEmail, validateOtp } from '../utils/validation';

interface VerifyLocationState {
  email?: string;
  infoMessage?: string;
  cooldownSeconds?: number;
  emailQueued?: boolean;
}

export function VerifyEmailPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = (location.state as VerifyLocationState | null) || null;

  const [email, setEmail] = useState(state?.email || '');
  const [otp, setOtp] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [otpError, setOtpError] = useState<string | undefined>();
  const [statusMessage, setStatusMessage] = useState<string | null>(
    state?.infoMessage || null
  );
  const [statusVariant, setStatusVariant] = useState<'info' | 'success' | 'warning' | 'error'>(
    state?.emailQueued === false ? 'warning' : 'info'
  );
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [verified, setVerified] = useState(false);

  const cooldown = useCooldown(state?.cooldownSeconds ?? 0);

  const handleVerify = async (event: FormEvent) => {
    event.preventDefault();
    if (isVerifying || verified) return;

    let hasError = false;
    if (!email.trim() || !isValidEmail(email)) {
      setEmailError('Enter the email address you registered with.');
      hasError = true;
    } else {
      setEmailError(undefined);
    }

    const codeErr = validateOtp(otp);
    if (codeErr) {
      setOtpError(codeErr);
      hasError = true;
    } else {
      setOtpError(undefined);
    }

    if (hasError) return;

    setIsVerifying(true);
    setStatusMessage(null);
    try {
      const response = await authService.verifyEmail({
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
      });
      setVerified(true);
      setStatusVariant('success');
      setStatusMessage(
        response.message || 'Email verified successfully. Redirecting to sign in…'
      );
      window.setTimeout(() => {
        navigate('/login', {
          replace: true,
          state: {
            email: email.trim().toLowerCase(),
            verifiedMessage: 'Email verified! You can now sign in with your password.',
          },
        });
      }, 1100);
    } catch (error) {
      const parsed = parseApiError(error, 'Verification failed.');
      setStatusVariant('error');
      setStatusMessage(parsed.message);
      if (parsed.fieldErrors.otp) setOtpError(parsed.fieldErrors.otp);
      if (parsed.fieldErrors.email) setEmailError(parsed.fieldErrors.email);
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    if (isResending || cooldown.isActive) return;

    if (!email.trim() || !isValidEmail(email)) {
      setEmailError('Enter a valid email address before requesting a new code.');
      return;
    }

    setEmailError(undefined);
    setIsResending(true);
    setStatusMessage(null);
    try {
      const response = await authService.resendVerification(email.trim().toLowerCase());
      setOtp('');
      setOtpError(undefined);
      setStatusVariant('info');
      setStatusMessage(response.message || 'A new verification code has been queued.');
      cooldown.start(response.data.resend_cooldown_seconds || 60);
    } catch (error) {
      const parsed = parseApiError(error, 'Unable to resend verification code.');
      if (parsed.retryAfter) {
        cooldown.start(parsed.retryAfter);
      }
      setStatusVariant('error');
      setStatusMessage(parsed.message);
    } finally {
      setIsResending(false);
    }
  };

  return (
    <AuthLayout
      badge="Step 2 of 2"
      title="Verify your email"
      subtitle="Enter the 6-digit one-time passcode sent to your inbox. Codes expire after 10 minutes."
      footer={
        <>
          Ready to sign in?{' '}
          <Link to="/login" className="font-semibold text-brand-700 hover:text-brand-800">
            Back to login
          </Link>
        </>
      }
    >
      <form onSubmit={handleVerify} className="space-y-5" noValidate>
        {statusMessage && (
          <Alert variant={statusVariant}>
            {statusMessage}
          </Alert>
        )}

        <Input
          label="Email address"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          value={email}
          disabled={verified}
          onChange={(e) => {
            setEmail(e.target.value);
            if (emailError) setEmailError(undefined);
          }}
          leftIcon={<Mail className="h-4 w-4" />}
          error={emailError}
          required
        />

        <div className="space-y-2">
          <span className="block text-sm font-medium text-ink-800">
            6-digit verification code
          </span>
          <OtpInput
            value={otp}
            onChange={(val) => {
              setOtp(val);
              if (otpError) setOtpError(undefined);
            }}
            disabled={verified || isVerifying}
            error={otpError}
          />
          <p className="text-xs text-ink-500">
            Tip: You can paste all 6 digits directly. In local Docker mode, open Mailpit at{' '}
            <span className="font-mono text-ink-700">http://localhost:8025</span>.
          </p>
        </div>

        {verified ? (
          <Link to="/login" state={{ email: email.trim().toLowerCase() }}>
            <Button fullWidth size="lg" leftIcon={<CheckCircle2 className="h-4 w-4" />}>
              Continue to sign in
            </Button>
          </Link>
        ) : (
          <Button
            type="submit"
            fullWidth
            size="lg"
            isLoading={isVerifying}
            loadingText="Verifying code…"
          >
            Verify email
          </Button>
        )}

        <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
          <span className="text-ink-500">Didn&apos;t receive the email?</span>
          <button
            type="button"
            onClick={handleResend}
            disabled={isResending || cooldown.isActive || verified}
            className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:text-brand-800 disabled:text-ink-400 disabled:cursor-not-allowed transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isResending ? 'animate-spin' : ''}`} />
            <span>
              {cooldown.isActive
                ? `Resend in ${cooldown.secondsLeft}s`
                : isResending
                ? 'Sending…'
                : 'Resend code'}
            </span>
          </button>
        </div>
      </form>
    </AuthLayout>
  );
}
