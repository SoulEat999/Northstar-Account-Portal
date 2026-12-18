import { Check, Circle } from 'lucide-react';
import { evaluatePasswordRules, getPasswordStrength } from '../../utils/validation';

interface PasswordStrengthMeterProps {
  password: string;
}

export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  const rules = evaluatePasswordRules(password);
  const strength = getPasswordStrength(password);

  return (
    <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/80 p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-ink-600">Password strength</span>
        <span
          className={`font-semibold ${
            strength.score === 5
              ? 'text-emerald-700'
              : strength.score >= 3
              ? 'text-amber-700'
              : strength.score > 0
              ? 'text-rose-600'
              : 'text-ink-500'
          }`}
        >
          {strength.label}
        </span>
      </div>
      <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((index) => (
          <div
            key={index}
            className={`h-1.5 rounded-full transition-colors duration-200 ${
              index <= strength.score ? strength.colorClass : 'bg-slate-200'
            }`}
          />
        ))}
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-0.5">
        {rules.map((rule) => (
          <li
            key={rule.key}
            className={`flex items-center gap-1.5 text-xs ${
              rule.passed ? 'text-emerald-700 font-medium' : 'text-ink-500'
            }`}
          >
            {rule.passed ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            ) : (
              <Circle className="h-3 w-3 shrink-0 text-slate-300" />
            )}
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
