import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, ArrowRight } from 'lucide-react';
import { AuthLayout } from '../layouts/AuthLayout';
import { Input } from '../components/ui/Input';
import { PasswordInput } from '../components/ui/PasswordInput';
import { Button } from '../components/ui/Button';
import { Alert } from '../components/ui/Alert';
import { useAuth } from '../contexts/AuthContext';
import { parseApiError } from '../utils/errors';
import { isValidEmail } from '../utils/validation';

interface LoginLocationState {
  email?: string;
  verifiedMessage?: string;
  resetMessage?: string;
  loggedOutMessage?: string;
  from?: string;
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const state = (location.state as LoginLocationState | null) || null;

  const [email, setEmail] = useState(state?.email || '');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [needsVerificationEmail, setNeedsVerificationEmail] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(
    state?.verifiedMessage || state?.resetMessage || state?.loggedOutMessage || null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    setServerError(null);
    setInfoMessage(null);
    setNeedsVerificationEmail(null);

    const nextErrors: { email?: string; password?: string } = {};
    if (!email.trim()) {
      nextErrors.email = 'Email address is required.';
    } else if (!isValidEmail(email)) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!password) {
      nextErrors.password = 'Password is required.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    try {
      await login({
        email: email.trim().toLowerCase(),
        password,
      });
      const target = state?.from && state.from.startsWith('/dashboard') ? state.from : '/dashboard';
      navigate(target, { replace: true });
    } catch (error) {
      const parsed = parseApiError(error, 'Sign in failed. Please check your credentials.');
      setFieldErrors(parsed.fieldErrors);
      setServerError(parsed.message);
      if (parsed.code === 'EMAIL_NOT_VERIFIED') {
        setNeedsVerificationEmail(parsed.email || email.trim().toLowerCase());
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      badge="Sign In"
      title="Welcome back"
      subtitle="Sign in with your verified email address to access your Northstar dashboard."
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-semibold text-brand-700 hover:text-brand-800">
            Create one
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {infoMessage && <Alert variant="success">{infoMessage}</Alert>}

        {serverError && (
          <Alert variant={needsVerificationEmail ? 'warning' : 'error'}>
            <div className="space-y-2">
              <p>{serverError}</p>
              {needsVerificationEmail && (
                <Link
                  to="/verify-email"
                  state={{ email: needsVerificationEmail }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-700"
                >
                  <span>Verify your email now</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              )}
            </div>
          </Alert>
        )}

        <Input
          label="Email address"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
          }}
          leftIcon={<Mail className="h-4 w-4" />}
          error={fieldErrors.email}
          required
        />

        <div className="space-y-1.5">
          <PasswordInput
            label="Password"
            name="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) {
                setFieldErrors((prev) => ({ ...prev, password: undefined }));
              }
            }}
            error={fieldErrors.password}
            required
          />
          <div className="flex justify-end">
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-brand-700 hover:text-brand-800"
            >
              Forgot password?
            </Link>
          </div>
        </div>

        <Button
          type="submit"
          fullWidth
          size="lg"
          isLoading={isSubmitting}
          loadingText="Signing in…"
        >
          Sign in
        </Button>

        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-ink-600 leading-relaxed">
          Local demo account:{' '}
          <span className="font-mono font-medium text-ink-900">demo@northstar.test</span>
          <span className="text-slate-400"> · </span>
          <span className="font-mono font-medium text-ink-900">DemoPass!2026</span>
        </div>
      </form>
    </AuthLayout>
  );
}
