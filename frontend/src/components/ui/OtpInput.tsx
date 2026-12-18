import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react';

interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  error?: string;
  idPrefix?: string;
}

export function OtpInput({
  value,
  onChange,
  length = 6,
  disabled = false,
  error,
  idPrefix = 'otp-digit',
}: OtpInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] || '');

  const setDigitAt = (index: number, nextDigit: string) => {
    const chars = Array.from({ length }, (_, idx) => value[idx] || '');
    chars[index] = nextDigit;
    onChange(chars.join('').slice(0, length));
  };

  const handleChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      setDigitAt(index, '');
      return;
    }
    if (cleaned.length > 1) {
      const merged = Array.from({ length }, (_, idx) => value[idx] || '');
      cleaned.split('').forEach((digit, offset) => {
        if (index + offset < length) {
          merged[index + offset] = digit;
        }
      });
      onChange(merged.join('').slice(0, length));
      const targetIndex = Math.min(index + cleaned.length, length - 1);
      inputRefs.current[targetIndex]?.focus();
      return;
    }

    setDigitAt(index, cleaned);
    if (index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace') {
      if (!digits[index] && index > 0) {
        event.preventDefault();
        setDigitAt(index - 1, '');
        inputRefs.current[index - 1]?.focus();
      }
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowRight' && index < length - 1) {
      event.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!pasted) return;
    onChange(pasted);
    const focusIndex = Math.min(pasted.length, length - 1);
    inputRefs.current[focusIndex]?.focus();
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-6 gap-2 sm:gap-2.5" role="group" aria-label="Six-digit verification code">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              inputRefs.current[index] = el;
            }}
            id={`${idPrefix}-${index}`}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={length}
            disabled={disabled}
            value={digit}
            aria-label={`Digit ${index + 1} of ${length}`}
            aria-invalid={Boolean(error) || undefined}
            onChange={(e) => handleChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onPaste={handlePaste}
            onFocus={(e) => e.target.select()}
            className={`h-12 sm:h-14 w-full rounded-xl border bg-white text-center font-mono text-xl sm:text-2xl font-semibold text-ink-900 shadow-soft transition-colors duration-150 ${
              error
                ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 focus:outline-none'
                : 'border-slate-300 hover:border-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 focus:outline-none'
            } disabled:bg-slate-50 disabled:text-ink-400`}
          />
        ))}
      </div>
      {error && (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}
