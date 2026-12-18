# Northstar — REST API Documentation

All endpoints are served under `/api/` using a same-origin proxy (`http://localhost:5173/api/*` → Django backend `:8000`) so HttpOnly session cookies and CSRF tokens work securely without storing credentials in `localStorage`.

## Common Conventions

- **Authentication:** Django server-side session cookie (`northstar_sessionid`, `HttpOnly`, `SameSite=Lax`, `Secure` in production).
- **CSRF Protection:** All unsafe methods (`POST`, `PATCH`, `PUT`, `DELETE`) require the `X-CSRFToken` header matching the `csrftoken` cookie issued by `GET /api/auth/csrf/`.
- **Success Envelope:**
  ```json
  {
    "success": true,
    "message": "Optional human-readable message",
    "data": {}
  }
  ```
- **Error Envelope:**
  ```json
  {
    "success": false,
    "code": "VALIDATION_ERROR",
    "message": "First actionable error message",
    "errors": {
      "field_name": ["Detailed validation error"]
    }
  }
  ```
  HTTP `429` responses also include `"retry_after": <seconds>` and the `Retry-After` response header.

---

## Endpoint Summary

| Method | Endpoint | Auth Required | Purpose |
|---|---|---|---|
| `GET` | `/api/health/` | No | Readiness check for PostgreSQL & Redis |
| `GET` | `/api/auth/csrf/` | No | Set `csrftoken` cookie & return token |
| `POST` | `/api/auth/register/` | No | Register unverified user & queue OTP |
| `POST` | `/api/auth/verify-email/` | No | Verify 6-digit email OTP |
| `POST` | `/api/auth/resend-verification/` | No | Resend email OTP (60s cooldown) |
| `POST` | `/api/auth/login/` | No | Sign in verified user & open session |
| `POST` | `/api/auth/logout/` | Optional (CSRF if authed) | Invalidate session & clear cookie |
| `GET` | `/api/auth/me/` | Yes (verified) | Current user & session security metadata |
| `POST` | `/api/auth/password/forgot/` | No | Request reset OTP (generic response) |
| `POST` | `/api/auth/password/reset/` | No | Reset password via OTP & revoke sessions |
| `POST` | `/api/auth/password/change/` | Yes (verified) | Change password & revoke other sessions |
| `POST` | `/api/auth/sessions/revoke-others/` | Yes (verified) | Revoke all sessions except current |
| `GET` | `/api/profile/` | Yes (verified) | Read authenticated user's profile |
| `PATCH` | `/api/profile/` | Yes (verified) | Update authenticated user's profile |

---

## Detailed Endpoint Reference

### `GET /api/health/`
- **Auth:** Public.
- **200 OK:** `{ "success": true, "status": "ok", "services": { "database": "ok", "cache": "ok" } }`
- **503 Service Unavailable:** Returned when database or Redis cache fails the ping check.

### `GET /api/auth/csrf/`
- **Auth:** Public.
- **200 OK:** Sets `csrftoken` cookie and returns `{ "success": true, "data": { "csrfToken": "<token>" } }`.

### `POST /api/auth/register/`
- **Auth:** Public (rate-limited per IP).
- **Body:**
  ```json
  {
    "full_name": "Rohan Kulkarni",
    "email": "rohan@northstar.test",
    "password": "StrongPassword!2026",
    "confirm_password": "StrongPassword!2026",
    "accept_terms": true
  }
  ```
- **201 Created:**
  ```json
  {
    "success": true,
    "message": "Account created! We sent a 6-digit verification code to your email address.",
    "data": {
      "email": "rohan@northstar.test",
      "full_name": "Rohan Kulkarni",
      "is_email_verified": false,
      "email_queued": true,
      "otp_expires_in_seconds": 600,
      "resend_cooldown_seconds": 60
    }
  }
  ```
- **Errors:** `400 VALIDATION_ERROR` (missing fields, invalid email, duplicate email, weak password, mismatched confirmation, unchecked terms), `429 RATE_LIMITED`.

### `POST /api/auth/verify-email/`
- **Auth:** Public (rate-limited per IP).
- **Body:** `{ "email": "rohan@northstar.test", "otp": "482910" }`
- **200 OK:** `{ "success": true, "message": "Email verified successfully. You can now sign in to your account.", "data": { "email": "rohan@northstar.test", "is_email_verified": true } }`
- **Errors:** `400` with `OTP_INVALID` (includes `attempts_remaining`), `OTP_EXPIRED`, `OTP_ALREADY_USED`, `OTP_INVALIDATED`, `OTP_MAX_ATTEMPTS`, `OTP_NOT_FOUND`, `VALIDATION_ERROR`; `429 RATE_LIMITED`.

### `POST /api/auth/resend-verification/`
- **Auth:** Public (rate-limited per IP + uniform 60s per-email cooldown).
- **Body:** `{ "email": "rohan@northstar.test" }`
- **200 OK:** `{ "success": true, "message": "If an unverified account exists for that email address, a new 6-digit verification code has been sent.", "data": { "resend_cooldown_seconds": 60 } }`
- **Errors:** `400 VALIDATION_ERROR`, `429 RATE_LIMITED` (with `retry_after` and `Retry-After`).

### `POST /api/auth/login/`
- **Auth:** Public (rate-limited per IP and per email).
- **Body:** `{ "email": "demo@northstar.test", "password": "DemoPass!2026" }`
- **200 OK:** Sets `northstar_sessionid` cookie (`HttpOnly`), rotates CSRF token, returns `{ "success": true, "message": "Signed in successfully.", "data": { "user": { ... } } }`.
- **Errors:** `401 INVALID_CREDENTIALS`, `403 EMAIL_NOT_VERIFIED` (returned only after password matches to avoid probing unverified accounts), `429 RATE_LIMITED`.

### `POST /api/auth/logout/`
- **Auth:** Optional (CSRF enforced when session is active).
- **200 OK:** Removes tracked session, flushes server-side session, deletes session cookie.

### `GET /api/auth/me/`
- **Auth:** Required (`IsAuthenticatedAndVerified` + matching `auth_epoch`).
- **200 OK:** Returns current user object and security summary (`active_sessions`, `session_cookie_httponly`, `csrf_protected`, `session_backend`).
- **Errors:** `403 FORBIDDEN` when unauthenticated or unverified.

### `POST /api/auth/password/forgot/`
- **Auth:** Public (rate-limited per IP; silent per-email cap to prevent enumeration).
- **Body:** `{ "email": "user@northstar.test" }`
- **200 OK:** Always returns identical generic confirmation message whether or not the email exists.

### `POST /api/auth/password/reset/`
- **Auth:** Public (rate-limited per IP).
- **Body:**
  ```json
  {
    "email": "user@northstar.test",
    "otp": "778899",
    "new_password": "BrandNewPassword!2026",
    "confirm_password": "BrandNewPassword!2026"
  }
  ```
- **200 OK:** Consumes OTP, hashes new password, increments `session_epoch`, invalidates all existing sessions.
- **Errors:** `400` (`OTP_INVALID`, `OTP_EXPIRED`, `OTP_ALREADY_USED`, `OTP_MAX_ATTEMPTS`, `VALIDATION_ERROR`), `429 RATE_LIMITED`.

### `POST /api/auth/password/change/`
- **Auth:** Required (`IsAuthenticatedAndVerified` + CSRF).
- **Body:** `{ "current_password": "...", "new_password": "...", "confirm_password": "..." }`
- **200 OK:** Updates password and revokes all *other* tracked sessions while keeping current session active.

### `POST /api/auth/sessions/revoke-others/`
- **Auth:** Required (`IsAuthenticatedAndVerified` + CSRF).
- **200 OK:** Deletes all tracked sessions belonging to the user except the current session and returns `revoked_sessions` and `active_sessions`.

### `GET /api/profile/` & `PATCH /api/profile/`
- **Auth:** Required (`IsAuthenticatedAndVerified` + CSRF on `PATCH`).
- **Isolation:** Strictly scoped to `request.user`. Query parameters like `?user_id=...` and body fields like `id` or `email` are ignored/read-only. `GET /api/profile/<uuid>/` is not exposed (`404`).
- **Editable `PATCH` Fields:** `full_name`, `organization`, `role_title`, `location`, `timezone`, `bio`.
