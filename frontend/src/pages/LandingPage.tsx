import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ShieldCheck,
  MailCheck,
  KeyRound,
  Lock,
  Layers,
  Database,
  Server,
  CheckCircle2,
} from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';

const securityFeatures = [
  {
    icon: MailCheck,
    title: 'Hashed Email OTP Verification',
    description:
      'Six-digit codes are generated with CSPRNG randomness, HMAC-SHA256 hashed at rest, expire in 10 minutes, and allow up to 5 attempts.',
  },
  {
    icon: Lock,
    title: 'Server-Side Session Authentication',
    description:
      'HttpOnly, SameSite session cookies backed by PostgreSQL and cached in Redis keep credentials completely out of browser storage.',
  },
  {
    icon: KeyRound,
    title: 'Safe Password Recovery',
    description:
      'Generic responses prevent email enumeration, while successful password resets automatically revoke every prior active session.',
  },
  {
    icon: ShieldCheck,
    title: 'Rate Limiting & CSRF Protection',
    description:
      'Redis-backed counters throttle repeated login, resend, and recovery requests alongside strict CSRF validation on state changes.',
  },
];

const workflowSteps = [
  {
    step: '01',
    title: 'Register',
    description: 'Create an account with validated credentials and strong password checks.',
  },
  {
    step: '02',
    title: 'Verify Email OTP',
    description: 'Receive a branded 6-digit verification code asynchronously via Celery & SMTP.',
  },
  {
    step: '03',
    title: 'Sign In Securely',
    description: 'Authenticate into an HttpOnly server-side session gated on verified email status.',
  },
  {
    step: '04',
    title: 'Manage Account',
    description: 'View account details, update profile information, and control active sessions.',
  },
];

const architecturePillars = [
  {
    icon: Layers,
    label: 'Modular Monolith',
    detail: 'React + TypeScript SPA paired with separated Django accounts & profiles modules.',
  },
  {
    icon: Database,
    label: 'PostgreSQL + Redis',
    detail: 'Transactional ACID persistence with Redis caching, sessions, rate limits, and broker.',
  },
  {
    icon: Server,
    label: 'Cloud-Ready Scaling',
    detail: 'Stateless backend workers designed to evolve onto ECS Fargate, RDS, SQS, and CloudFront.',
  },
];

export function LandingPage() {
  return (
    <PublicLayout>
      {/* Hero */}
      <section className="relative border-b border-slate-200 bg-white bg-subtle-grid">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-6">
              <Badge variant="brand">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Zero-Trust Session Architecture
              </Badge>

              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-ink-900 leading-[1.12]">
                Secure account management, built with production discipline.
              </h1>

              <p className="max-w-xl text-base sm:text-lg leading-relaxed text-ink-600">
                Northstar is a minimalist account portal delivering validated user registration,
                asynchronous email OTP verification, session-based authentication, password recovery,
                and a personalised dashboard.
              </p>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Link to="/register">
                  <Button size="lg" rightIcon={<ArrowRight className="h-4 w-4" />} className="w-full sm:w-auto">
                    Create account
                  </Button>
                </Link>
                <Link to="/login">
                  <Button variant="secondary" size="lg" className="w-full sm:w-auto">
                    Sign in
                  </Button>
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-sm text-ink-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  HttpOnly cookie sessions
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  Async Celery OTP email
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  PostgreSQL &amp; Redis
                </span>
              </div>
            </div>

            {/* Minimal account security summary preview card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-500">
                      Security Posture
                    </p>
                    <p className="mt-1 text-base font-semibold text-ink-900">
                      Account Protection Controls
                    </p>
                  </div>
                  <Badge variant="success">Active</Badge>
                </div>

                <dl className="space-y-3.5 text-sm">
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-600">Password hashing</dt>
                    <dd className="font-mono text-xs font-medium text-ink-900 bg-slate-100 px-2 py-1 rounded-md">
                      PBKDF2-SHA256
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-600">OTP storage</dt>
                    <dd className="font-mono text-xs font-medium text-ink-900 bg-slate-100 px-2 py-1 rounded-md">
                      HMAC-SHA256
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-600">OTP validity window</dt>
                    <dd className="font-medium text-ink-900">10 minutes · single-use</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-600">Session transport</dt>
                    <dd className="font-medium text-ink-900">HttpOnly · SameSite=Lax</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-600">Rate limiting</dt>
                    <dd className="font-medium text-ink-900">Redis-backed</dd>
                  </div>
                </dl>

                <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-3 text-xs text-ink-600 leading-relaxed">
                  Local email testing powered by <strong className="text-ink-900">Mailpit</strong> — inspect
                  verification and password-reset OTP messages immediately at{' '}
                  <span className="font-mono text-ink-800">localhost:8025</span>.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Security highlights */}
      <section id="security" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-3 mb-12">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-brand-700">
            Security Engineering
          </p>
          <h2 className="text-3xl font-semibold tracking-tight text-ink-900">
            Defense in depth across every account flow
          </h2>
          <p className="text-ink-600 leading-relaxed">
            Authentication logic is centralised on the Django backend so every endpoint enforces
            consistent validation, transaction locking, and access control.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          {securityFeatures.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft transition-shadow hover:shadow-card"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 border border-brand-100 text-brand-700 mb-4">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="text-base font-semibold text-ink-900 mb-2">{title}</h3>
              <p className="text-sm leading-relaxed text-ink-600">{description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Workflow */}
      <section id="workflow" className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-3 mb-12">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-brand-700">
              Authentication Flow
            </p>
            <h2 className="text-3xl font-semibold tracking-tight text-ink-900">
              Four clear steps from signup to dashboard
            </h2>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {workflowSteps.map(({ step, title, description }) => (
              <div
                key={step}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 space-y-3"
              >
                <span className="font-mono text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-100 px-2 py-1 rounded-md inline-block">
                  STEP {step}
                </span>
                <h3 className="text-base font-semibold text-ink-900">{title}</h3>
                <p className="text-sm leading-relaxed text-ink-600">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture */}
      <section id="architecture" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 sm:p-10 shadow-card">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 mb-10">
            <div className="max-w-xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-brand-700">
                Scalable Design
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink-900">
                Simple locally, engineered for cloud scale
              </h2>
              <p className="text-sm sm:text-base text-ink-600 leading-relaxed">
                Starts as a clean Docker Compose modular monolith and documents a production path
                towards 10,000 concurrent users with managed AWS infrastructure.
              </p>
            </div>
            <div className="flex gap-3 shrink-0">
              <Link to="/register">
                <Button>Get started</Button>
              </Link>
              <Link to="/login">
                <Button variant="secondary">Sign in</Button>
              </Link>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {architecturePillars.map(({ icon: Icon, label, detail }) => (
              <div
                key={label}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-2.5"
              >
                <Icon className="h-5 w-5 text-brand-700" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-ink-900">{label}</h3>
                <p className="text-xs leading-relaxed text-ink-600">{detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
