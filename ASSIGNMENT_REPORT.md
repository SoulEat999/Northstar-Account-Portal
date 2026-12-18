# Assignment Report — Northstar: Secure Account Portal

## 1. Project Title

**Northstar — Secure Account Portal**

- **Repository:** https://github.com/SoulEat999/Northstar-Account-Portal
- **Architecture Style:** Modular Monolith (React + TypeScript frontend, Django REST Framework backend, PostgreSQL, Redis, Celery, Mailpit)
- **Author / Demo Dataset:** Strictly fictitious local test records (`demo@northstar.test` / `Aanya Sharma`)

---

## 2. Introduction

Modern web applications rely on secure identity management to protect user accounts, personal profiles, and authenticated sessions. Poorly implemented authentication flows commonly suffer from weak password policies, plain-text or guessable verification tokens, client-side token exposure in `localStorage`, missing CSRF protections, email enumeration leaks, and broken session invalidation after password resets.

**Northstar — Secure Account Portal** is a full-stack academic web application designed with production-minded security and clean software architecture. It implements complete account onboarding, email ownership verification via time-bounded one-time passcodes (OTPs), session-based authentication, password recovery, and a personalised account dashboard, while demonstrating a clear horizontal scaling path toward **10,000 concurrent users** using cloud computing.

---

## 3. Problem Statement

Basic student login projects frequently store unverified accounts, send emails synchronously inside HTTP request handlers, accept unlimited OTP guesses, expose user records through guessable IDs, or lack a credible architecture for scaling beyond a single laptop server. The problem addressed by this project is twofold:

1. Build a clean, usable, working account portal implementing all six required authentication workflows using strong, defensible security controls.
2. Explain technically how the application architecture should evolve—supported by cloud computing—if demand grows to **10,000 concurrent users**, without over-engineering the initial academic build into unnecessary microservices.

---

## 4. Objectives

1. Implement validated user registration with case-insensitive unique emails and strong password enforcement.
2. Persist user accounts, hashed OTPs, profiles, and tracked sessions in PostgreSQL.
3. Implement email verification using cryptographically secure, hashed, single-use 6-digit OTPs delivered asynchronously via Celery and Mailpit SMTP.
4. Implement secure login and logout using server-side HttpOnly sessions and CSRF protection, blocking unverified users.
5. Implement forgot-password and password-reset workflows with anti-enumeration responses and full session revocation.
6. Provide a personalised, protected SaaS-style dashboard strictly isolated to the currently authenticated user.
7. Design, document, and explain a scalable AWS cloud architecture for serving 10,000 concurrent users.

---

## 5. Functional Requirements

| ID | Requirement | Status |
|---|---|---|
| FR-1 | User registration with full name, email, password, confirmation, terms acceptance, and validation | Implemented |
| FR-2 | Persistent storage of user information, OTPs, profiles, and sessions in PostgreSQL | Implemented (migrations generated) |
| FR-3 | User login and logout with session restoration on page refresh | Implemented |
| FR-4 | Email verification using 6-digit email OTP with resend cooldown and expiry | Implemented |
| FR-5 | Forgot password and password reset with OTP verification and session invalidation | Implemented |
| FR-6 | Personalised authenticated dashboard with profile editing, password change, and session controls | Implemented |

---

## 6. Non-Functional Requirements

- **Security:** PBKDF2-SHA256 password hashing, HMAC-SHA256 OTP hashing, HttpOnly/SameSite session cookies, CSRF validation, Redis-backed rate limiting, transaction locking, generic forgot-password responses, zero credentials in `localStorage`.
- **Reliability & Responsiveness:** Asynchronous email delivery through Celery prevents slow SMTP servers from blocking registration or reset requests. Database transactions and `SELECT FOR UPDATE` locks guard OTP state changes.
- **Maintainability:** Logical separation inside a modular monolith (`frontend/`, `backend/config/`, `backend/accounts/`, `backend/profiles/`, `docs/`, `tests/`).
- **Usability & Accessibility:** Minimalist SaaS UI, responsive desktop/mobile navigation, visible focus states, inline field validation, loading states, duplicate-submit prevention, and accessible 6-digit OTP entry with paste and keyboard navigation.
- **Scalability:** Stateless backend workers sharing session state and rate limits via Redis, backed by PostgreSQL.

---

## 7. Technology Stack

| Layer | Selection | Justification |
|---|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS | Fast type-safe SPA with reusable UI primitives and code splitting |
| Routing & HTTP | React Router v6, Axios | Protected/guest route guards and cookie + CSRF interceptor handling |
| Icons | Lucide React | Crisp, consistent vector iconography |
| Backend | Python 3.12, Django 5.1, Django REST Framework 3.15 | Built-in auth, password hashing, ORM protections, and structured API serializers |
| Background Tasks | Celery 5.4 | Reliable asynchronous SMTP delivery with exponential backoff retries |
| Database | PostgreSQL 16 | ACID transactions, UUID primary keys, functional unique indexes, row locking |
| Cache / Broker | Redis 7 (`django-redis`) | Shared session caching, atomic rate-limit counters, Celery broker/result store |
| Local Email | Mailpit | Zero-risk local SMTP sink (`:1025`) with web inbox UI (`:8025`) |
| Containers | Docker & Docker Compose | Reproducible multi-service local execution across Windows/macOS/Linux |
| Testing | pytest, pytest-django, Vitest, React Testing Library, Playwright, k6 | Layered verification across unit, API, component, E2E, and load-test planning |

---

## 8. System Architecture

Northstar uses a **modular monolithic architecture** rather than microservices. A single Django codebase is organised into focused apps (`accounts` and `profiles`) with clear service boundaries, avoiding distributed-system overhead (network hops, eventual consistency, separate deployments) while keeping the codebase easy to extract later if needed.

- **Visual Diagram:** [`docs/architecture.svg`](docs/architecture.svg)
- **Mermaid Source:** [`docs/architecture.mmd`](docs/architecture.mmd)

All frontend API requests use a **same-origin proxy** (`/api/*`):
- In local development, Vite proxies `/api/*` from `http://localhost:5173` to Django at `http://backend:8000`.
- In production reference config ([`frontend/nginx.conf`](frontend/nginx.conf)), Nginx serves static React bundles and reverse-proxies `/api/*` to Gunicorn.

Same-origin routing eliminates cross-origin cookie headaches and keeps `SameSite=Lax`, `HttpOnly`, and CSRF protections strict and simple.

---

## 9. Frontend Architecture

The React + TypeScript application under `frontend/src/` separates concerns clearly:

- `components/ui/`: Reusable minimalist primitives (`Button`, `Input`, `PasswordInput`, `OtpInput`, `PasswordStrengthMeter`, `Alert`, `Badge`, `Card`, `Checkbox`, `Spinner`).
- `layouts/`: Three dedicated layouts (`PublicLayout`, `AuthLayout`, `DashboardLayout` with responsive sidebar/mobile drawer).
- `pages/`: `LandingPage`, `RegisterPage`, `VerifyEmailPage`, `LoginPage`, `ForgotPasswordPage`, `ResetPasswordPage`, `DashboardPage`, and `NotFoundPage`.
- `services/`: `api.ts` configures Axios (`withCredentials: true`) and automatically fetches/attaches `X-CSRFToken` on unsafe HTTP methods (`POST`, `PATCH`, `PUT`, `DELETE`). `authService.ts` wraps every REST endpoint.
- `contexts/AuthContext.tsx`: Restores authenticated state on page refresh via `GET /api/auth/me/`. No session IDs or auth tokens are stored in `localStorage` or `sessionStorage`.
- `components/ProtectedRoute.tsx` & `GuestRoute.tsx`: Enforce route-level redirects after session verification resolves.

---

## 10. Backend Architecture

The Django backend under `backend/` is divided into three packages:

1. **`config/`**: Environment-driven settings (`settings.py`), URL routing with JSON `handler404`/`handler500`, WSGI/ASGI entrypoints, Celery app (`celery.py`), and an isolated unit-test settings module (`settings_test.py`).
2. **`accounts/`**:
   - `models.py`: Custom `User` (UUID PK, unique case-insensitive email, `is_email_verified`, `session_epoch`), `EmailOTP`, and `UserSession`.
   - `services.py`: CSPRNG OTP generation (`secrets.randbelow`), HMAC-SHA256 hashing scoped to `user_id` and `purpose`, atomic issuance/verification using `SELECT FOR UPDATE`, async Celery dispatch after DB commit, and session tracking/revocation.
   - `authentication.py`: `EpochSessionAuthentication` verifies CSRF and checks that `request.session["auth_epoch"] == user.session_epoch`.
   - `rate_limit.py`: Redis-backed fixed-window counters and resend cooldown helpers.
   - `exceptions.py`: Custom DRF exception handler returning a consistent `{ success, code, message, errors }` JSON envelope.
   - `tasks.py`: Branded HTML + text OTP email tasks with automatic retry backoff and zero OTP logging.
3. **`profiles/`**: 1:1 `UserProfile` model exposing `GET` and `PATCH /api/profile/` strictly scoped to `request.user`.

Full endpoint specifications are documented in [`docs/api-documentation.md`](docs/api-documentation.md).

---

## 11. Database Design

The relational schema is defined in [`docs/database-schema.mmd`](docs/database-schema.mmd) and captured by Django migrations in `backend/accounts/migrations/0001_initial.py` and `backend/profiles/migrations/0001_initial.py`.

Key tables and constraints:

- **`accounts_user`**: UUID primary key, normalized lowercase email, database-level case-insensitive unique constraint (`unique_user_email_ci` on `Lower("email")`), Django PBKDF2-SHA256 password hash, `is_email_verified` (indexed), `date_joined`, `last_login`, `password_updated_at`, and `session_epoch`.
- **`accounts_email_otp`**: UUID PK, foreign key to `accounts_user`, `purpose` (`email_verification` | `password_reset`), `otp_hash` (HMAC-SHA256 — never plaintext), `expires_at`, `attempts`, `consumed_at`, `invalidated_at`, `created_at`, plus composite lookup indexes (`otp_user_purpose_created_idx`, `otp_active_lookup_idx`).
- **`accounts_user_session`**: Tracks active server-side `session_key` values per user for dashboard count display and targeted revocation.
- **`profiles_user_profile`**: Strict 1:1 profile extension (`user_id` PK & FK) holding `organization`, `role_title`, `location`, `timezone`, `bio`, and `updated_at`.
- **`django_session`**: PostgreSQL backing store for `cached_db` sessions cached in Redis.

---

## 12. Registration Workflow

1. User completes full name, email, password, confirm password, and terms acceptance on `/register`.
2. Client validation checks formats and live password strength rules; button enters loading state to block duplicate submits.
3. `POST /api/auth/register/` checks per-IP rate limit, validates via `RegisterSerializer` (returning all field errors together), normalises email (`strip().lower()`), and checks uniqueness.
4. Inside `transaction.atomic()`, Django hashes the password with PBKDF2-SHA256, creates `User(is_email_verified=False)` and `UserProfile`, and issues a hashed 6-digit OTP valid for 10 minutes.
5. After the transaction commits, Celery task `send_verification_otp_email.delay(...)` is enqueued. If queuing transiently fails, registration still succeeds and returns `email_queued: false` so the user can retry via **Resend code**.
6. Frontend navigates to `/verify-email` carrying the email via router navigation state (no browser storage).

---

## 13. Authentication Workflow

1. User submits email and password on `/login`.
2. `POST /api/auth/login/` applies per-IP and per-email Redis rate limits.
3. Django authenticates password credentials first. Only after credentials match does the server return `403 EMAIL_NOT_VERIFIED` if the account is unverified (preventing unauthenticated status probing).
4. On valid verified login, Django rotates the session key (preventing session fixation), stores `auth_epoch`, records `UserSession`, rotates the CSRF token, and sets the `HttpOnly`, `SameSite=Lax` cookie `northstar_sessionid`.
5. Refreshing the browser triggers `GET /api/auth/me/` inside `AuthContext` to rehydrate authenticated state from the server.
6. Logout (`POST /api/auth/logout/`) deletes the `UserSession` record, flushes the server-side session from PostgreSQL and Redis, clears the cookie, and resets frontend state.

Sequence diagram: [`docs/authentication-workflow.mmd`](docs/authentication-workflow.mmd).

---

## 14. Email Verification

- **OTP Generation:** `secrets.randbelow(1_000_000)` formatted to 6 digits (`000000`–`999999`).
- **Storage:** HMAC-SHA256 keyed with `OTP_HASH_KEY` (domain-separated with `user_id` and `purpose`), verified using constant-time `hmac.compare_digest`.
- **Lifecycle Controls:** 10-minute expiration, single-use (`consumed_at`), 5 maximum failed attempts (incremented and committed even on HTTP 400 responses before locking the OTP via `invalidated_at`), 60-second resend cooldown, and invalidation of prior active codes whenever a replacement is issued.
- **Race Protection:** `User.objects.select_for_update()` and `EmailOTP.objects.select_for_update()` inside `transaction.atomic()` prevent concurrent requests from double-consuming the same OTP or bypassing attempt limits.
- **Email Delivery:** Branded HTML and plain-text templates (`backend/templates/emails/`) rendered and dispatched by Celery workers to Mailpit SMTP (`mailpit:1025`). Plaintext OTPs are never written to application logs.

---

## 15. Password Recovery

1. User submits their email on `/forgot-password`.
2. `POST /api/auth/password/forgot/` enforces IP rate limits and always returns the exact same generic HTTP 200 message regardless of whether the email exists, preventing account enumeration.
3. For active registered accounts inside allowed limits, a hashed `password_reset` OTP is created and sent asynchronously via Celery and Mailpit.
4. On `/reset-password`, user enters email, 6-digit OTP, new password, and confirmation.
5. `POST /api/auth/password/reset/` verifies and consumes the reset OTP atomically, hashes the new password, updates `password_updated_at`, deletes all tracked `UserSession` records and `django_session` entries, and increments `session_epoch` — immediately invalidating every existing session across PostgreSQL and Redis.
6. User is redirected to `/login` to sign in with the new password.

---

## 16. Personalised Dashboard

Authenticated, verified users access `/dashboard`, structured with a sidebar (Overview, Profile, Security) and mobile navigation drawer:

- **Overview:** Personalised welcome greeting, email verification status badge, member-since date, last sign-in timestamp, active server-side session count, profile summary, and security posture panel.
- **Profile:** Editable form for full name, organization, role/title, location, timezone, and bio (email is read-only). Backend strictly resolves `request.user` — passing `?user_id=...` or body `id` has zero effect, and `/api/profile/<uuid>/` returns JSON `404`.
- **Security:** In-session password change (`POST /api/auth/password/change/` revoking *other* sessions), **Sign out all other sessions** (`POST /api/auth/sessions/revoke-others/`), and current-session logout.

---

## 17. Security Measures Summary

1. Django PBKDF2-SHA256 password hashing with salt.
2. Django built-in validators (similarity, min length 10, common, numeric) plus uppercase/lowercase/digit/symbol complexity validator.
3. Mirror client-side and server-side validation with unified error handling.
4. CSRF protection (`csrftoken` cookie + `X-CSRFToken` header) on all unsafe methods.
5. Server-side `cached_db` sessions stored in PostgreSQL and cached in Redis.
6. `HttpOnly`, `SameSite=Lax` session cookies (`Secure=True` configurable for HTTPS production).
7. HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and strict referrer policy.
8. HMAC-SHA256 OTP hashing bound to user ID and purpose, constant-time comparison.
9. 10-minute OTP expiration and single-use consumption with `SELECT FOR UPDATE` locking.
10. 5-attempt OTP lockout committed safely without rolling back attempt counters.
11. 60-second OTP resend cooldown with uniform anti-enumeration behavior.
12. Redis-backed rate limiting on register, login, resend, verify, and forgot-password routes.
13. SQL injection mitigation through Django ORM parameterised queries.
14. XSS mitigation through React's default DOM escaping and avoiding dangerous HTML injection.
15. Environment-based secret management (`.env` gitignored; `.env.example` contains placeholders only; production raises `ImproperlyConfigured` if `DJANGO_SECRET_KEY` is missing).
16. Generic forgot-password responses to prevent email enumeration.
17. Authenticated & email-verified permission gate (`IsAuthenticatedAndVerified`) + `session_epoch` check on every protected endpoint.
18. Consistent JSON `404`/`500` handlers that avoid exposing stack traces or internal templates.
19. Zero authentication tokens or session identifiers in `localStorage` or `sessionStorage`.
20. No OTPs written to application logs.

---

## 18. Testing Methodology

A layered testing strategy was implemented:

- **Backend Automated Tests (`pytest` / `pytest-django`):** Covers registration validation, case-insensitive duplicate rejection, password/OTP hashing verification, async email task queuing and HTML/text template rendering, OTP success/invalid/expired/reuse/max-attempt/cooldown/invalidation logic, unverified login rejection, login/logout/`/me/` lifecycle, CSRF endpoint, login rate limiting, generic forgot-password anti-enumeration, password reset with full session invalidation, and cross-user profile isolation.
- **Frontend Unit & Component Tests (`Vitest` + React Testing Library):** Tests landing page CTAs, registration validation and navigation to `/verify-email`, unauthenticated `/dashboard` redirect, login into personalised dashboard, forgot-password generic confirmation and reset validation, and 6-digit OTP submission.
- **Type Checking & Production Bundling:** TypeScript (`tsc --noEmit`) and Vite production build (`npm run build`).
- **End-to-End & Visual Testing (`tests/frontend/e2e/verify_and_capture.mjs`):** Automated Playwright script driving both complete user journeys against the running Docker stack and extracting live OTPs from Mailpit's API while saving screenshots into `screenshots/`.
- **Load Testing Plan & Script:** Optional k6 script ([`tests/load/k6_auth_load_test.js`](tests/load/k6_auth_load_test.js)) and staged ramp-up methodology ([`docs/load-testing-plan.md`](docs/load-testing-plan.md)).

---

## 19. Actual Test Results

Results below reflect only commands genuinely executed in this environment (no fabricated metrics):

### Backend (`pytest` — Live PostgreSQL 16 & Redis 7 in Docker)
- **Command:** `docker compose exec -T backend pytest` (`settings: config.settings`, Python 3.12.16)
- **Result:** **23 passed, 0 failed** (22.16s) against real PostgreSQL 16 and Redis 7 containers.
- **Earlier isolated run:** `backend\.venv\Scripts\python.exe -m pytest --ds=config.settings_test` also passed **23/23** (0.77s).
- **Issues caught and fixed during testing & container bring-up:**
  1. `RegisterSerializer` previously skipped cross-field password mismatch validation when `accept_terms` failed field validation; refactored to return all validation errors together.
  2. Added custom JSON `handler404` and `handler500` in `config/urls.py` so unknown API routes (e.g. `/api/profile/<uuid>/`) always return clean JSON `404` responses (also resolving a Python 3.14 + Django 5.1.7 template-context copy bug on default HTML 404 pages).
  3. Pinned `kombu==5.4.2` in `backend/requirements.txt` after the live Celery worker hit `kombu.exceptions.VersionMismatch` (`kombu 5.7.0` required `redis-py >= 6.1.0` while `requirements.txt` pins `redis==5.2.1`).
  4. Updated `backend/entrypoint.sh` to parse `CREATE_DEMO_USER` case-insensitively (`True` / `true` / `1`), ensuring the fictitious demo account (`demo@northstar.test`) seeds automatically on startup.
  5. Pinned `backend/Dockerfile` to `python:3.12-slim-bookworm` (bypassing a corrupted cached `python:3.12-slim` layer from the earlier host disk-full error without deleting volumes) and added `backend/.dockerignore` and `frontend/.dockerignore`.

### Django System Check & Migrations
- `manage.py check`: **0 issues identified.**
- `manage.py showmigrations accounts profiles` (live PostgreSQL 16): **`accounts.0001_initial [X]`** and **`profiles.0001_initial [X]`** applied cleanly alongside `auth`, `admin`, `contenttypes`, and `sessions`.
- Demo user check (live PostgreSQL 16): `[{'email': 'demo@northstar.test', 'full_name': 'Aanya Sharma', 'is_email_verified': True}]`.

### Frontend TypeScript, Build & Unit Tests
- `docker compose exec -T frontend npm run typecheck`: **Passed (0 errors).**
- `docker compose exec -T frontend npm test` (`vitest run`): **1 test file passed, 6 tests passed, 0 failed** (5.14s inside Docker; also 6/6 on host in 7.62s).
- `npm run build` (`tsc -b && vite build`): **Passed** (`dist/` built in 4.28s; `index.html` 1.21 kB, CSS 25.00 kB / 5.12 kB gzip, app JS 82.56 kB / 20.32 kB gzip, `http` chunk 60.08 kB / 22.57 kB gzip, `vendor` chunk 163.15 kB / 53.34 kB gzip).

### Docker Compose Stack & Health Checks
- `docker compose config --quiet`: **Passed (exit 0).**
- `docker compose up -d --build`: **All 6 services running** after migrating Docker Desktop storage to `D:\DockerData\DockerDesktopWSL`:
  - `db` (`postgres:16-alpine`): `healthy`
  - `redis` (`redis:7-alpine`): `healthy`
  - `mailpit` (`axllent/mailpit:latest`): `healthy` (`GET /livez` → HTTP `200 OK`)
  - `backend` (`gunicorn config.wsgi:application`): `healthy` (`GET http://localhost:8000/api/health/` → `{"success":true,"status":"ok","services":{"database":"ok","cache":"ok"}}`)
  - `celery` (`celery -A config worker`): connected to `redis://redis:6379/1`, registered both email tasks, and confirmed `ready`
  - `frontend` (Vite dev server): running on `http://localhost:5173`; same-origin proxy `GET http://localhost:5173/api/health/` → `{"success":true,"status":"ok","services":{"database":"ok","cache":"ok"}}`

### Live Playwright End-to-End Tests & Mailpit Email Delivery
- **Command:** `node verify_and_capture.mjs` (Playwright Chromium v1260 against live Docker stack)
- **Result:** **All 14 steps passed** (18s):
  - Landing page render & screenshot
  - Registration form submission & redirect to `/verify-email`
  - Asynchronous Celery task delivered branded HTML+text verification email to Mailpit (`id=7JMh3dmHchtIkZ2TITLLDb`, Mailpit HTML Check **93%**)
  - Unverified login blocked with `"verify your email address before signing in"`
  - 6-digit OTP verification succeeded & redirected to `/login`
  - Login succeeded, dashboard loaded personalised user info, session survived full page reload
  - Logout cleared session and redirected `/dashboard` → `/login`
  - Forgot-password returned generic anti-enumeration confirmation & delivered reset OTP email via Celery → Mailpit
  - Password reset succeeded & login with the **new** password succeeded
- **Celery log privacy audit:** Worker logs recorded `user_id` and delivery status only; **no plaintext OTP codes** were logged.

### Load Testing Status
- No 10,000-user load test has been executed against this local academic setup. A staged test plan ([`docs/load-testing-plan.md`](docs/load-testing-plan.md)) and optional k6 script ([`tests/load/k6_auth_load_test.js`](tests/load/k6_auth_load_test.js)) are included.

---

## 20. Application Screenshots

All **9 genuine screenshots** were captured automatically from the live Docker Compose stack via [`tests/frontend/e2e/verify_and_capture.mjs`](tests/frontend/e2e/verify_and_capture.mjs) and visually inspected:

| # | File | Screen |
|---|---|---|
| 1 | [`screenshots/01-landing-page.png`](screenshots/01-landing-page.png) | Landing page with hero, security posture card, and architecture overview |
| 2 | [`screenshots/02-registration-page.png`](screenshots/02-registration-page.png) | Registration form with live password strength meter |
| 3 | [`screenshots/03-email-otp-verification.png`](screenshots/03-email-otp-verification.png) | 6-digit OTP verification screen with resend countdown (`Resend in 56s`) |
| 4 | [`screenshots/04-mailpit-verification-email.png`](screenshots/04-mailpit-verification-email.png) | Branded HTML verification email inside Mailpit Web UI (HTML Check 93%) |
| 5 | [`screenshots/05-login-page.png`](screenshots/05-login-page.png) | Login page showing verified confirmation banner |
| 6 | [`screenshots/06-forgot-password.png`](screenshots/06-forgot-password.png) | Forgot password page with generic anti-enumeration response |
| 7 | [`screenshots/07-password-reset.png`](screenshots/07-password-reset.png) | Password reset form with 6-digit reset OTP and strength rules |
| 8 | [`screenshots/08-personalised-dashboard.png`](screenshots/08-personalised-dashboard.png) | Personalised dashboard after reload showing verification status & active session |
| 9 | [`screenshots/09-post-logout.png`](screenshots/09-post-logout.png) | Post-logout login page showing secure sign-out confirmation |

---

## 21. Scalability for 10,000 Concurrent Users

### Important Distinction: Concurrent Users vs. Simultaneous Requests

- **10,000 concurrent users** refers to 10,000 users holding active sessions and interacting over a shared window (with realistic think times, e.g., 5–15 seconds between clicks). At 10 seconds average think time, steady-state throughput is roughly **~1,000 requests/second (RPS)** — not 10,000 simultaneous requests in the same millisecond.
- **10,000 simultaneous requests (RPS)** is far heavier and would require substantially higher compute capacity, larger connection pools, and burst-tested infrastructure.

Furthermore, adopting cloud infrastructure alone does **not** guarantee 10,000-user capacity. Actual capacity must be validated via staged load testing (see [`docs/load-testing-plan.md`](docs/load-testing-plan.md)).

### Recommended Architectural Changes

1. **Load Balancing:** Place an **Application Load Balancer (ALB)** in front of multiple Gunicorn/Django instances to distribute requests across Availability Zones, terminate TLS, and route traffic only to tasks passing `GET /api/health/`.
2. **Stateless Horizontal Scaling:** Run multiple stateless backend container replicas. Keep zero session or rate-limit state in local process memory; Northstar already uses Redis-cached PostgreSQL sessions and Redis rate-limit counters so any backend replica can serve any authenticated user.
3. **Database Scaling:** Move from single-container PostgreSQL to **managed PostgreSQL (Amazon RDS)** with:
   - Proper indexes (already modelled on `email`, `is_email_verified`, OTP lookup keys, and session keys).
   - **Connection pooling** via **PgBouncer** (transaction pooling) or **RDS Proxy** so auto-scaled backend tasks do not exhaust `max_connections`.
   - Multi-AZ high availability, automated backups with point-in-time recovery, query monitoring (`Performance Insights`), and optional **read replicas** for read-heavy dashboards.
   - Avoid premature database sharding unless single-primary write throughput genuinely becomes a bottleneck.
4. **Redis Caching:** Use **Amazon ElastiCache for Redis** (clustered/replicated) for shared sessions, hot profile caching with explicit TTLs and write-through invalidation on `PATCH /api/profile/`, and atomic rate limiting. PostgreSQL always remains the source of truth.
5. **Asynchronous Processing:** Offload SMTP/email delivery and slow background jobs to **Amazon SQS** (replacing or complementing Redis as the broker) consumed by auto-scaled Celery/worker tasks, keeping API latency low during registration bursts.
6. **Frontend Scaling:** Build the Vite bundle into **Amazon S3** and deliver globally through **Amazon CloudFront** with Brotli/Gzip compression, immutable cache headers on hashed JS/CSS chunks, and React code splitting.
7. **Auto-Scaling Policies:** Scale backend tasks dynamically using CPU usage (e.g., target 60%), memory usage (70%), ALB request count per target, p95 response latency, and SQS queue depth for background email workers.

---

## 22. Role of Cloud Computing (Proposed AWS Architecture)

Proposed cloud deployment diagram: [`docs/cloud-scalability.mmd`](docs/cloud-scalability.mmd).

| Component | Recommended AWS Service | Role |
|---|---|---|
| Static Frontend | Amazon S3 | Durable static hosting for compiled Vite/React assets |
| CDN | Amazon CloudFront | Edge caching, TLS, compression, single-origin routing (`/api/*` → ALB) |
| Web Firewall | AWS WAF | OWASP rules, bot mitigation, edge rate limiting |
| Load Balancer | Application Load Balancer | Multi-AZ request distribution & `/api/health/` checks |
| Backend & Workers | Amazon ECS with Fargate | Serverless containers for stateless Django & Celery workers |
| Database | Amazon RDS PostgreSQL | Managed Multi-AZ relational DB, PITR backups, optional read replicas |
| Cache & Rate Limits | Amazon ElastiCache Redis | Shared low-latency sessions, caching, throttling |
| Background Queue | Amazon SQS | Durable managed queue decoupled from API servers |
| Transactional Email | Amazon SES | High-deliverability SMTP/API email replacing local Mailpit |
| Secret Management | AWS Secrets Manager | Encrypted rotation of DB passwords, `DJANGO_SECRET_KEY`, `OTP_HASH_KEY` |
| Observability | Amazon CloudWatch | Centralised logs, latency/error dashboards, alarms |
| Backups & DR | RDS Automated Backups | Continuous snapshots and point-in-time recovery |

**Key Cloud Benefits:** Elastic scaling for traffic spikes, Multi-AZ high availability, automated patching and backups, reduced server administration, geographic latency reduction via CloudFront edge nodes, built-in observability, and pay-as-you-use pricing suitable for growing workloads.

*(In accordance with assignment scope, no paid AWS infrastructure was provisioned or deployed.)*

---

## 23. Conclusion

Northstar demonstrates how a well-structured modular monolith can implement all six academic authentication requirements cleanly while adhering to modern security principles: PBKDF2 password hashing, HMAC-hashed single-use OTPs with row-level transaction locking, asynchronous email delivery via Celery and Mailpit, HttpOnly server-side sessions backed by PostgreSQL and Redis, CSRF protection, anti-enumeration recovery flows, and strict per-user profile isolation. All six Docker Compose services ran cleanly, live backend tests (23/23 against PostgreSQL 16 and Redis 7), frontend tests (6/6), TypeScript/Vite checks, and all 14 Playwright end-to-end steps (including live Mailpit email OTP extraction and all 9 genuine screenshots) passed.
