import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  leftIcon?: ReactNode;
  rightAdornment?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, id, name, leftIcon, rightAdornment, className = '', ...rest },
  ref
) {
  const inputId = id || name || label.toLowerCase().replace(/\s+/g, '-');
  const errorId = error ? `${inputId}-error` : undefined;
  const hintId = hint && !error ? `${inputId}-hint` : undefined;

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={inputId}
        className="block text-sm font-medium text-ink-800"
      >
        {label}
      </label>
      <div className="relative">
        {leftIcon && (
          <span
            className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-ink-400"
            aria-hidden="true"
          >
            {leftIcon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          name={name}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={errorId || hintId}
          className={`block w-full rounded-lg border bg-white py-2.5 text-sm text-ink-900 placeholder:text-ink-400 transition-colors duration-150 ${
            leftIcon ? 'pl-10' : 'pl-3.5'
          } ${rightAdornment ? 'pr-11' : 'pr-3.5'} ${
            error
              ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 focus:outline-none'
              : 'border-slate-300 hover:border-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 focus:outline-none'
          } disabled:bg-slate-50 disabled:text-ink-500 ${className}`}
          {...rest}
        />
        {rightAdornment && (
          <span className="absolute inset-y-0 right-0 flex items-center pr-2">
            {rightAdornment}
          </span>
        )}
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      )}
      {hint && !error && (
        <p id={hintId} className="text-xs text-ink-500">
          {hint}
        </p>
      )}
    </div>
  );
});
