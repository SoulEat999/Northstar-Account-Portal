import type { ReactNode } from 'react';
import { ShieldCheck, KeyRound, MailCheck } from 'lucide-react';
import { NorthstarLogo } from '../components/NorthstarLogo';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
  badge?: string;
}

export function AuthLayout({ title, subtitle, children, footer, badge }: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-12">
      {/* Left minimal security panel (desktop) */}
      <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between border-r border-slate-200 bg-white p-10 xl:p-12">
        <NorthstarLogo size="lg" showSubtitle />

        <div className="space-y-8 max-w-md">
          <div className="space-y-3">
            <h2 className="text-2xl font-semibold tracking-tight text-ink-900 leading-snug">
              Identity controls engineered for clarity and trust.
            </h2>
            <p className="text-sm leading-relaxed text-ink-600">
              Every Northstar account is protected by server-side HttpOnly sessions,
              CSRF validation, rate limiting, and hashed single-use email verification codes.
            </p>
          </div>

          <ul className="space-y-4">
            <li className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 border border-brand-100">
                <MailCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink-900">Hashed 6-digit OTP verification</p>
                <p className="text-xs leading-relaxed text-ink-500">
                  10-minute expiration, 5-attempt cap, and 60-second resend cooldown.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 border border-brand-100">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink-900">Zero tokens in browser storage</p>
                <p className="text-xs leading-relaxed text-ink-500">
                  HttpOnly, SameSite session cookies backed by PostgreSQL and Redis.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 border border-brand-100">
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink-900">Instant session revocation</p>
                <p className="text-xs leading-relaxed text-ink-500">
                  Password resets invalidate every prior active session automatically.
                </p>
              </div>
            </li>
          </ul>
        </div>

        <p className="text-xs text-ink-400">
          Northstar Secure Account Portal &middot; Modular Monolith Architecture
        </p>
      </aside>

      {/* Right form container */}
      <main className="flex min-h-screen flex-col items-center justify-center px-4 py-10 sm:px-6 lg:col-span-7 lg:px-12">
        <div className="mb-8 lg:hidden">
          <NorthstarLogo size="md" showSubtitle />
        </div>

        <div className="w-full max-w-[440px]">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-card">
            <div className="mb-6 space-y-2">
              {badge && (
                <span className="inline-flex items-center rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-brand-800">
                  {badge}
                </span>
              )}
              <h1 className="text-2xl font-semibold tracking-tight text-ink-900">
                {title}
              </h1>
              <p className="text-sm leading-relaxed text-ink-600">{subtitle}</p>
            </div>

            {children}
          </div>

          {footer && (
            <div className="mt-5 text-center text-sm text-ink-600">{footer}</div>
          )}
        </div>
      </main>
    </div>
  );
}
