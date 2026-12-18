import type { InputHTMLAttributes, ReactNode } from 'react';

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
  error?: string;
}

export function Checkbox({ label, error, id, name, className = '', ...rest }: CheckboxProps) {
  const checkboxId = id || name || 'checkbox';
  return (
    <div className="space-y-1">
      <label
        htmlFor={checkboxId}
        className={`flex items-start gap-2.5 text-sm text-ink-700 cursor-pointer select-none ${className}`}
      >
        <input
          id={checkboxId}
          name={name}
          type="checkbox"
          aria-invalid={Boolean(error) || undefined}
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-brand-700 focus:ring-2 focus:ring-brand-600/30"
          {...rest}
        />
        <span className="leading-snug">{label}</span>
      </label>
      {error && (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}
