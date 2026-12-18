import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, User as UserIcon } from 'lucide-react';
import { AuthLayout } from '../layouts/AuthLayout';
import { Input } from '../components/ui/Input';
import { PasswordInput } from '../components/ui/PasswordInput';
import { PasswordStrengthMeter } from '../components/ui/PasswordStrengthMeter';
import { Checkbox } from '../components/ui/Checkbox';
import { Button } from '../components/ui/Button';
import { Alert } from '../components/ui/Alert';
import { authService } from '../services/authService';
import { parseApiError } from '../utils/errors';
import { isValidEmail, validateFullName, validatePassword } from '../utils/validation';

interface FormErrors {
  full_name?: string;
  email?: string;
  password?: string;
  confirm_password?: string;
  accept_terms?: string;
}

export function RegisterPage() {
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [errors, setErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    const nameErr = validateFullName(fullName);
    if (nameErr) next.full_name = nameErr;

    if (!email.trim()) {
      next.email = 'Email address is required.';
    } else if (!isValidEmail(email)) {
      next.email = 'Enter a valid email address.';
    }

    if (!password) {
      next.password = 'Password is required.';
    } else {
      const pwdErr = validatePassword(password);
      if (pwdErr) next.password = pwdErr;
    }

    if (!confirmPassword) {
      next.confirm_password = 'Please confirm your password.';
    } else if (password !== confirmPassword) {
      next.confirm_password = 'Passwords do not match.';
    }

    if (!acceptTerms) {
      next.accept_terms = 'You must accept the terms and conditions to continue.';
    }
    return next;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    setServerError(null);
    const clientErrors = validate();
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);
    try {
      const response = await authService.register({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        confirm_password: confirmPassword,
        accept_terms: acceptTerms,
      });

      navigate('/verify-email', {
        replace: true,
        state: {
          email: response.data.email,
          infoMessage: response.message,
          cooldownSeconds: response.data.resend_cooldown_seconds,
          emailQueued: response.data.email_queued,
        },
      });
    } catch (error) {
      const parsed = parseApiError(error, 'Could not complete registration.');
      setErrors(parsed.fieldErrors);
      setServerError(parsed.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      badge="Create Account"
      title="Register for Northstar"
      subtitle="Enter your details below to create an account. We will send a 6-digit OTP to verify your email."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-brand-700 hover:text-brand-800">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {serverError && <Alert variant="error">{serverError}</Alert>}

        <Input
          label="Full name"
          name="full_name"
          autoComplete="name"
          placeholder="e.g., Rohan Kulkarni"
          value={fullName}
          onChange={(e) => {
            setFullName(e.target.value);
            if (errors.full_name) setErrors((prev) => ({ ...prev, full_name: undefined }));
          }}
          leftIcon={<UserIcon className="h-4 w-4" />}
          error={errors.full_name}
          required
        />

        <Input
          label="Email address"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
          }}
          leftIcon={<Mail className="h-4 w-4" />}
          error={errors.email}
          required
        />

        <PasswordInput
          label="Password"
          name="password"
          autoComplete="new-password"
          placeholder="Create a strong password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
          }}
          error={errors.password}
          required
        />

        <PasswordStrengthMeter password={password} />

        <PasswordInput
          label="Confirm password"
          name="confirm_password"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (errors.confirm_password) {
              setErrors((prev) => ({ ...prev, confirm_password: undefined }));
            }
          }}
          error={errors.confirm_password}
          required
        />

        <Checkbox
          id="accept_terms"
          name="accept_terms"
          checked={acceptTerms}
          onChange={(e) => {
            setAcceptTerms(e.target.checked);
            if (errors.accept_terms) setErrors((prev) => ({ ...prev, accept_terms: undefined }));
          }}
          error={errors.accept_terms}
          label={
            <>
              I agree to the{' '}
              <span className="font-medium text-ink-900">Terms of Service</span> and{' '}
              <span className="font-medium text-ink-900">Privacy Policy</span> for this
              demonstration portal.
            </>
          }
        />

        <Button
          type="submit"
          fullWidth
          size="lg"
          isLoading={isSubmitting}
          loadingText="Creating account…"
        >
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
