import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, ArrowRight } from 'lucide-react';
import { AuthLayout } from '../layouts/AuthLayout';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { Alert } from '../components/ui/Alert';
import { authService } from '../services/authService';
import { parseApiError } from '../utils/errors';
import { isValidEmail } from '../utils/validation';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    setServerError(null);
    setSuccessMessage(null);

    if (!email.trim()) {
      setEmailError('Email address is required.');
      return;
    }
    if (!isValidEmail(email)) {
      setEmailError('Enter a valid email address.');
      return;
    }

    setEmailError(undefined);
    setIsSubmitting(true);
    try {
      const normalized = email.trim().toLowerCase();
      const response = await authService.forgotPassword(normalized);
      setSuccessMessage(
        response.message ||
          'If an account exists for that email address, we have sent a 6-digit password reset code.'
      );
    } catch (error) {
      const parsed = parseApiError(error, 'Unable to process password reset request.');
      setServerError(parsed.message);
      if (parsed.fieldErrors.email) setEmailError(parsed.fieldErrors.email);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      badge="Password Recovery"
      title="Forgot your password?"
      subtitle="Enter the email address associated with your account. We will send a 6-digit reset code if an eligible account exists."
      footer={
        <>
          Remembered your password?{' '}
          <Link to="/login" className="font-semibold text-brand-700 hover:text-brand-800">
            Back to sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {serverError && <Alert variant="error">{serverError}</Alert>}

        {successMessage && (
          <Alert variant="success" title="Check your inbox">
            <div className="space-y-2.5">
              <p>{successMessage}</p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                onClick={() =>
                  navigate('/reset-password', {
                    state: { email: email.trim().toLowerCase() },
                  })
                }
              >
                Enter reset code
              </Button>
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
            if (emailError) setEmailError(undefined);
          }}
          leftIcon={<Mail className="h-4 w-4" />}
          error={emailError}
          hint="For your security, we display the same confirmation whether or not an email is registered."
          required
        />

        <Button
          type="submit"
          fullWidth
          size="lg"
          isLoading={isSubmitting}
          loadingText="Sending reset code…"
        >
          Send reset code
        </Button>

        <div className="text-center pt-1">
          <Link
            to="/reset-password"
            state={email.trim() ? { email: email.trim().toLowerCase() } : undefined}
            className="text-xs font-medium text-ink-600 hover:text-brand-700"
          >
            Already have a 6-digit reset code?
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}
