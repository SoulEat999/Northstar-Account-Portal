# Northstar — Secure Account Portal

Northstar is a full-stack academic web application demonstrating modern, production-inspired account management built on a **modular monolithic architecture** with **React + TypeScript**, **Django REST Framework**, **PostgreSQL**, **Redis**, **Celery**, **Mailpit**, and **Docker Compose**.

**GitHub Repository:** https://github.com/SoulEat999/Northstar-Account-Portal

---

## Main Features

1. **User Registration with Validation** — Client-side and backend validation for full name, unique case-insensitive email, strong password complexity (length ≥ 10, upper, lower, digit, special character), password confirmation, and terms acceptance.
2. **PostgreSQL Persistence** — Custom UUID-based `User` model authenticating via normalized email, plus `EmailOTP`, `UserProfile`, and `UserSession` tables with ACID transactions and row-level locking (`SELECT FOR UPDATE`).
3. **Email Verification with 6-Digit OTP** — Cryptographically secure (`secrets.randbelow`) 6-digit OTPs, HMAC-SHA256 hashed at rest, 10-minute expiration, single-use enforcement, 5-attempt cap, 60-second resend cooldown, and invalidation of superseded codes.
4. **Secure Login & Logout** — Django server-side sessions cached in Redis and persisted in PostgreSQL, `HttpOnly` + `SameSite=Lax` cookies, CSRF protection, unverified-account blocking, login rate limiting, and zero auth tokens stored in `localStorage`.
5. **Forgot Password & Password Reset** — Generic anti-enumeration response, asynchronous reset OTP email delivery, password strength validation, and instant revocation of all existing sessions via `session_epoch` rotation.
6. **Personalised Dashboard** — Protected SaaS-style account dashboard showing welcome message, verified email status, account creation date, last login, active session count, editable profile (`GET`/`PATCH /api/profile/` strictly scoped to `request.user`), password change, and sign-out-other-sessions controls.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, React Router v6, Axios, Lucide React |
| **Backend** | Python 3.12, Django 5.1, Django REST Framework 3.15, Gunicorn, Celery 5.4 |
| **Database & Cache** | PostgreSQL 16, Redis 7 (`django-redis`, sessions, rate limiting, Celery broker) |
| **Email Testing** | Mailpit (SMTP `:1025`, Web UI `:8025`) with branded HTML + plain-text templates |
| **Infrastructure** | Docker, Docker Compose (plus production `nginx.conf` same-origin blueprint) |
| **Testing** | pytest / pytest-django, Vitest + React Testing Library, Playwright E2E, k6 script |

---

## System Requirements

- **Docker Desktop** (with Docker Compose v2/v5+) running on Windows 11, macOS, or Linux
- **Git** (to clone or publish the repository)
- *(Optional, for local non-Docker commands)* Node.js 22+ and Python 3.12+

---

## Quick Start (Docker Compose)

1. **Clone the repository:**
   ```bash
   git clone https://github.com/SoulEat999/Northstar-Account-Portal.git
   cd Northstar-Account-Portal
   ```

2. **Create your local `.env` file from `.env.example`:**
   ```powershell
   # Windows PowerShell
   Copy-Item .env.example .env
   ```
   Edit `.env` and replace the three placeholder secrets (`DJANGO_SECRET_KEY`, `OTP_HASH_KEY`, `POSTGRES_PASSWORD`) with strong local values. Never commit `.env`.

3. **Build and launch all services:**
   ```bash
   docker compose up --build
   ```
   The backend container automatically waits for PostgreSQL, Redis, and Mailpit health checks, runs `manage.py migrate`, collects static files, and creates the fictitious demo account (`demo@northstar.test`).

4. **Stop services:**
   ```bash
   docker compose down
   ```

---

## Local Service URLs

| Service | URL |
|---|---|
| Frontend (React + Vite) | http://localhost:5173 |
| Backend API (Django + Gunicorn) | http://localhost:8000 |
| Health Check | http://localhost:8000/api/health/ |
| Mailpit Web UI (Email OTP Inbox) | http://localhost:8025 |
| PostgreSQL | `localhost:5432` |
| Redis | `localhost:6379` |

---

## Demo Account Credentials

Strictly fictitious credentials seeded automatically for local testing only:

| Field | Value |
|---|---|
| Name | Aanya Sharma |
| Email | `demo@northstar.test` |
| Password | `DemoPass!2026` |

You can re-create or reset this demo account at any time with:

```bash
docker compose exec backend python manage.py create_demo_user
```

---

## Testing Email Verification

1. Open http://localhost:5173/register.
2. Register with a fictitious email address (e.g., `student.test@northstar.test`) and a strong password (10+ characters, uppercase, lowercase, number, and symbol).
3. You are redirected to `/verify-email`.
4. Open Mailpit at http://localhost:8025 and view the branded **"Verify your Northstar account email"** message.
5. Copy the 6-digit OTP and enter (or paste) it on the verification page.
6. Confirm you are redirected to `/login` and can now sign in to your personalised dashboard. *(Trying to sign in before verifying is rejected with HTTP 403.)*

---

## Testing Password Reset

1. Open http://localhost:5173/forgot-password.
2. Enter your registered fictitious email address and click **Send reset code**. Notice the generic confirmation message designed to prevent email enumeration.
3. Open Mailpit at http://localhost:8025 and open **"Reset your Northstar account password"**.
4. Click **Enter reset code** (or navigate to `/reset-password`), enter the 6-digit code and a new strong password, and submit.
5. All previously active sessions are invalidated automatically. Sign in with the new password to verify recovery.

---

## Running Automated Tests

### Backend Tests (`pytest`)
```bash
docker compose exec backend pytest
```

### Frontend Unit & Component Tests (`Vitest` + React Testing Library)
```bash
docker compose exec frontend npm test
```

### TypeScript Check & Production Build
```bash
docker compose exec frontend npm run build
```

### End-to-End Verification & Screenshots (Playwright)
With the Docker Compose stack running:
```bash
cd tests/frontend/e2e
npm install
npx playwright install chromium
npm run test:e2e
```

---

## Project Documentation & Deliverables

- **Assignment Report (includes 10,000 concurrent users & AWS cloud analysis):** [`ASSIGNMENT_REPORT.md`](ASSIGNMENT_REPORT.md)
- **API Documentation:** [`docs/api-documentation.md`](docs/api-documentation.md)
- **System Architecture Diagrams:**
  - [`docs/architecture.svg`](docs/architecture.svg)
  - [`docs/architecture.mmd`](docs/architecture.mmd)
  - [`docs/database-schema.mmd`](docs/database-schema.mmd)
  - [`docs/authentication-workflow.mmd`](docs/authentication-workflow.mmd)
  - [`docs/cloud-scalability.mmd`](docs/cloud-scalability.mmd)
- **Load Testing Plan & Script:** [`docs/load-testing-plan.md`](docs/load-testing-plan.md) and [`tests/load/k6_auth_load_test.js`](tests/load/k6_auth_load_test.js)
- **Application Screenshots:** [`screenshots/`](screenshots/)
