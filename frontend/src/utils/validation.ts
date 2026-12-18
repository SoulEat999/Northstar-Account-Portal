const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_REGEX.test(value.trim());
}

export interface PasswordRuleResult {
  key: string;
  label: string;
  passed: boolean;
}

export function evaluatePasswordRules(password: string): PasswordRuleResult[] {
  return [
    { key: 'length', label: 'At least 10 characters', passed: password.length >= 10 },
    { key: 'upper', label: 'One uppercase letter', passed: /[A-Z]/.test(password) },
    { key: 'lower', label: 'One lowercase letter', passed: /[a-z]/.test(password) },
    { key: 'digit', label: 'One number', passed: /\d/.test(password) },
    {
      key: 'special',
      label: 'One special character',
      passed: /[^A-Za-z0-9\s]/.test(password),
    },
  ];
}

export function getPasswordStrength(password: string): {
  score: number;
  label: string;
  colorClass: string;
} {
  if (!password) {
    return { score: 0, label: 'Enter password', colorClass: 'bg-slate-200' };
  }
  const rules = evaluatePasswordRules(password);
  const passed = rules.filter((r) => r.passed).length;
  if (passed <= 2) {
    return { score: passed, label: 'Weak', colorClass: 'bg-rose-500' };
  }
  if (passed <= 4) {
    return { score: passed, label: 'Good', colorClass: 'bg-amber-500' };
  }
  return { score: passed, label: 'Strong', colorClass: 'bg-emerald-600' };
}

export function validatePassword(password: string): string | null {
  const failed = evaluatePasswordRules(password).find((r) => !r.passed);
  if (failed) {
    return `Password must include: ${failed.label.toLowerCase()}.`;
  }
  return null;
}

export function validateFullName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Full name is required.';
  if (trimmed.length < 2) return 'Full name must be at least 2 characters.';
  if (trimmed.length > 150) return 'Full name must be 150 characters or fewer.';
  if (/\d/.test(trimmed)) return 'Full name should not contain numbers.';
  return null;
}

export function validateOtp(otp: string): string | null {
  if (!/^\d{6}$/.test(otp.trim())) {
    return 'Enter the complete 6-digit numeric code.';
  }
  return null;
}
