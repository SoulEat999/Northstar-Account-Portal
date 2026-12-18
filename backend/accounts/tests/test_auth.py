from datetime import timedelta
from unittest.mock import patch

import pytest
from django.core import mail
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import EmailOTP, User, UserSession
from accounts.services import hash_otp, issue_otp
from accounts.tasks import (
    send_password_reset_otp_email,
    send_verification_otp_email,
)


@pytest.fixture(autouse=True)
def clear_cache_before_test():
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def api_client():
    return APIClient(enforce_csrf_checks=False)


def _create_verified_user(
    email="arjun@northstar.test",
    full_name="Arjun Mehta",
    password="StrongPassword!2026",
):
    return User.objects.create_user(
        email=email,
        full_name=full_name,
        password=password,
        is_email_verified=True,
        email_verified_at=timezone.now(),
    )


def _create_otp_for_user(user, purpose, raw_otp="123456", minutes_valid=10, created_ago_seconds=0):
    now = timezone.now()
    created_at = now - timedelta(seconds=created_ago_seconds)
    expires_at = created_at + timedelta(minutes=minutes_valid)
    return EmailOTP.objects.create(
        user=user,
        purpose=purpose,
        otp_hash=hash_otp(str(user.id), purpose, raw_otp),
        created_at=created_at,
        expires_at=expires_at,
    )


@pytest.mark.django_db
class TestRegistration:
    def test_successful_registration_hashes_password_and_otp_and_queues_email(self, api_client):
        with patch("accounts.views.send_verification_otp_email.delay") as mock_delay:
            res = api_client.post(
                "/api/auth/register/",
                {
                    "full_name": "Priya Nair",
                    "email": "  Priya.Nair@Northstar.TEST  ",
                    "password": "StrongPassword!2026",
                    "confirm_password": "StrongPassword!2026",
                    "accept_terms": True,
                },
                format="json",
            )

        assert res.status_code == 201
        assert res.data["success"] is True
        assert res.data["data"]["email"] == "priya.nair@northstar.test"
        assert res.data["data"]["is_email_verified"] is False
        assert res.data["data"]["email_queued"] is True

        user = User.objects.get(email="priya.nair@northstar.test")
        assert user.check_password("StrongPassword!2026")
        assert user.password != "StrongPassword!2026"
        assert user.is_email_verified is False

        otp = EmailOTP.objects.get(user=user, purpose=EmailOTP.Purpose.EMAIL_VERIFICATION)
        assert mock_delay.called
        sent_otp = mock_delay.call_args[0][3]
        assert len(sent_otp) == 6 and sent_otp.isdigit()
        assert otp.otp_hash != sent_otp
        assert otp.otp_hash == hash_otp(str(user.id), EmailOTP.Purpose.EMAIL_VERIFICATION, sent_otp)

    def test_invalid_email_rejected(self, api_client):
        res = api_client.post(
            "/api/auth/register/",
            {
                "full_name": "Priya Nair",
                "email": "not-an-email",
                "password": "StrongPassword!2026",
                "confirm_password": "StrongPassword!2026",
                "accept_terms": True,
            },
            format="json",
        )
        assert res.status_code == 400
        assert res.data["success"] is False
        assert "email" in res.data["errors"]

    def test_duplicate_email_case_insensitive_rejected(self, api_client):
        _create_verified_user(email="kavya@northstar.test")
        res = api_client.post(
            "/api/auth/register/",
            {
                "full_name": "Kavya Rao",
                "email": "KAVYA@NORTHSTAR.TEST",
                "password": "StrongPassword!2026",
                "confirm_password": "StrongPassword!2026",
                "accept_terms": True,
            },
            format="json",
        )
        assert res.status_code == 400
        assert "email" in res.data["errors"]

    def test_weak_password_rejected(self, api_client):
        res = api_client.post(
            "/api/auth/register/",
            {
                "full_name": "Rohan Das",
                "email": "rohan@northstar.test",
                "password": "password",
                "confirm_password": "password",
                "accept_terms": True,
            },
            format="json",
        )
        assert res.status_code == 400
        assert "password" in res.data["errors"]

    def test_mismatched_passwords_and_unchecked_terms_rejected(self, api_client):
        res = api_client.post(
            "/api/auth/register/",
            {
                "full_name": "Rohan Das",
                "email": "rohan@northstar.test",
                "password": "StrongPassword!2026",
                "confirm_password": "DifferentPassword!2026",
                "accept_terms": False,
            },
            format="json",
        )
        assert res.status_code == 400
        assert "confirm_password" in res.data["errors"]
        assert "accept_terms" in res.data["errors"]


@pytest.mark.django_db
class TestEmailVerificationOTP:
    def test_successful_otp_verification(self, api_client):
        user = User.objects.create_user(
            email="devika@northstar.test",
            full_name="Devika Sen",
            password="StrongPassword!2026",
        )
        _create_otp_for_user(user, EmailOTP.Purpose.EMAIL_VERIFICATION, raw_otp="654321")

        res = api_client.post(
            "/api/auth/verify-email/",
            {"email": "devika@northstar.test", "otp": "654321"},
            format="json",
        )
        assert res.status_code == 200
        user.refresh_from_db()
        assert user.is_email_verified is True
        assert user.email_verified_at is not None

        otp = EmailOTP.objects.get(user=user)
        assert otp.consumed_at is not None

    def test_incorrect_otp_rejected_and_increments_attempts(self, api_client):
        user = User.objects.create_user(
            email="devika@northstar.test",
            full_name="Devika Sen",
            password="StrongPassword!2026",
        )
        _create_otp_for_user(user, EmailOTP.Purpose.EMAIL_VERIFICATION, raw_otp="654321")

        res = api_client.post(
            "/api/auth/verify-email/",
            {"email": "devika@northstar.test", "otp": "000000"},
            format="json",
        )
        assert res.status_code == 400
        assert res.data["code"] == "OTP_INVALID"
        assert res.data["attempts_remaining"] == 4
        otp = EmailOTP.objects.get(user=user)
        assert otp.attempts == 1

    def test_expired_otp_rejected(self, api_client):
        user = User.objects.create_user(
            email="devika@northstar.test",
            full_name="Devika Sen",
            password="StrongPassword!2026",
        )
        _create_otp_for_user(
            user,
            EmailOTP.Purpose.EMAIL_VERIFICATION,
            raw_otp="654321",
            minutes_valid=10,
            created_ago_seconds=601,
        )

        res = api_client.post(
            "/api/auth/verify-email/",
            {"email": "devika@northstar.test", "otp": "654321"},
            format="json",
        )
        assert res.status_code == 400
        assert res.data["code"] == "OTP_EXPIRED"
        user.refresh_from_db()
        assert user.is_email_verified is False

    def test_otp_reuse_prevented_for_password_reset(self, api_client):
        user = _create_verified_user(email="meera@northstar.test")
        _create_otp_for_user(user, EmailOTP.Purpose.PASSWORD_RESET, raw_otp="246810")

        first = api_client.post(
            "/api/auth/password/reset/",
            {
                "email": "meera@northstar.test",
                "otp": "246810",
                "new_password": "NewStrongPassword!2026",
                "confirm_password": "NewStrongPassword!2026",
            },
            format="json",
        )
        assert first.status_code == 200

        second = api_client.post(
            "/api/auth/password/reset/",
            {
                "email": "meera@northstar.test",
                "otp": "246810",
                "new_password": "AnotherPassword!2026",
                "confirm_password": "AnotherPassword!2026",
            },
            format="json",
        )
        assert second.status_code == 400
        assert second.data["code"] == "OTP_ALREADY_USED"

    def test_attempt_limit_invalidates_otp_after_five_failures(self, api_client):
        user = User.objects.create_user(
            email="limit@northstar.test",
            full_name="Limit Test",
            password="StrongPassword!2026",
        )
        _create_otp_for_user(user, EmailOTP.Purpose.EMAIL_VERIFICATION, raw_otp="112233")

        for expected_remaining in [4, 3, 2, 1, 0]:
            res = api_client.post(
                "/api/auth/verify-email/",
                {"email": "limit@northstar.test", "otp": "999999"},
                format="json",
            )
            assert res.status_code == 400
            assert res.data["attempts_remaining"] == expected_remaining

        assert res.data["code"] == "OTP_MAX_ATTEMPTS"

        # Even the real code must now be rejected.
        retry_real = api_client.post(
            "/api/auth/verify-email/",
            {"email": "limit@northstar.test", "otp": "112233"},
            format="json",
        )
        assert retry_real.status_code == 400
        assert retry_real.data["code"] == "OTP_MAX_ATTEMPTS"

    def test_resend_cooldown_and_previous_otp_invalidation(self, api_client):
        user = User.objects.create_user(
            email="resend@northstar.test",
            full_name="Resend User",
            password="StrongPassword!2026",
        )
        with patch("accounts.views.send_verification_otp_email.delay") as mock_delay:
            first = api_client.post(
                "/api/auth/resend-verification/",
                {"email": "resend@northstar.test"},
                format="json",
            )
            assert first.status_code == 200
            assert mock_delay.call_count == 1
            first_otp = mock_delay.call_args[0][3]

            # Immediate resend is blocked by cooldown.
            blocked = api_client.post(
                "/api/auth/resend-verification/",
                {"email": "resend@northstar.test"},
                format="json",
            )
            assert blocked.status_code == 429
            assert blocked.data["retry_after"] > 0

        # Simulate elapsed cooldown and verify replacement invalidates first OTP.
        EmailOTP.objects.filter(user=user).update(
            created_at=timezone.now() - timedelta(seconds=65)
        )
        replacement = issue_otp(user, EmailOTP.Purpose.EMAIL_VERIFICATION, enforce_cooldown=True)
        assert replacement.ok is True
        assert replacement.raw_otp != first_otp

        old_try = api_client.post(
            "/api/auth/verify-email/",
            {"email": "resend@northstar.test", "otp": first_otp},
            format="json",
        )
        assert old_try.status_code == 400

        new_try = api_client.post(
            "/api/auth/verify-email/",
            {"email": "resend@northstar.test", "otp": replacement.raw_otp},
            format="json",
        )
        assert new_try.status_code == 200


@pytest.mark.django_db
class TestLoginLogoutAndSessions:
    def test_unverified_user_cannot_login(self, api_client):
        User.objects.create_user(
            email="pending@northstar.test",
            full_name="Pending User",
            password="StrongPassword!2026",
            is_email_verified=False,
        )
        res = api_client.post(
            "/api/auth/login/",
            {"email": "pending@northstar.test", "password": "StrongPassword!2026"},
            format="json",
        )
        assert res.status_code == 403
        assert res.data["code"] == "EMAIL_NOT_VERIFIED"

    def test_invalid_credentials_rejected(self, api_client):
        _create_verified_user()
        res = api_client.post(
            "/api/auth/login/",
            {"email": "arjun@northstar.test", "password": "WrongPassword!999"},
            format="json",
        )
        assert res.status_code == 401
        assert res.data["code"] == "INVALID_CREDENTIALS"

    def test_login_me_and_logout_flow(self, api_client):
        _create_verified_user()
        login_res = api_client.post(
            "/api/auth/login/",
            {"email": "arjun@northstar.test", "password": "StrongPassword!2026"},
            format="json",
        )
        assert login_res.status_code == 200
        assert login_res.data["data"]["user"]["email"] == "arjun@northstar.test"

        me_res = api_client.get("/api/auth/me/")
        assert me_res.status_code == 200
        assert me_res.data["data"]["user"]["full_name"] == "Arjun Mehta"
        assert me_res.data["data"]["security"]["active_sessions"] >= 1

        logout_res = api_client.post("/api/auth/logout/")
        assert logout_res.status_code == 200

        after_logout = api_client.get("/api/auth/me/")
        assert after_logout.status_code == 403

    def test_unauthenticated_dashboard_access_blocked(self, api_client):
        assert api_client.get("/api/auth/me/").status_code == 403
        assert api_client.get("/api/profile/").status_code == 403

    def test_csrf_endpoint_sets_cookie_and_returns_token(self, api_client):
        res = api_client.get("/api/auth/csrf/")
        assert res.status_code == 200
        assert res.data["data"]["csrfToken"]
        assert "csrftoken" in res.cookies

    def test_login_rate_limiting(self, api_client, settings):
        settings.LOGIN_RATE_LIMIT_EMAIL = 3
        _create_verified_user()

        for _ in range(3):
            r = api_client.post(
                "/api/auth/login/",
                {"email": "arjun@northstar.test", "password": "WrongPassword!1"},
                format="json",
            )
            assert r.status_code == 401

        blocked = api_client.post(
            "/api/auth/login/",
            {"email": "arjun@northstar.test", "password": "WrongPassword!1"},
            format="json",
        )
        assert blocked.status_code == 429
        assert "Retry-After" in blocked


@pytest.mark.django_db
class TestPasswordRecoveryAndEmailTasks:
    def test_forgot_password_returns_generic_response(self, api_client):
        _create_verified_user(email="known@northstar.test")
        with patch("accounts.views.send_password_reset_otp_email.delay") as mock_delay:
            unknown = api_client.post(
                "/api/auth/password/forgot/",
                {"email": "nobody@northstar.test"},
                format="json",
            )
            known = api_client.post(
                "/api/auth/password/forgot/",
                {"email": "known@northstar.test"},
                format="json",
            )

        assert unknown.status_code == 200
        assert known.status_code == 200
        assert unknown.data["message"] == known.data["message"]
        assert mock_delay.call_count == 1

    def test_password_reset_updates_password_and_invalidates_sessions(self, api_client):
        user = _create_verified_user(email="reset@northstar.test", password="OldPassword!2026")
        login_res = api_client.post(
            "/api/auth/login/",
            {"email": "reset@northstar.test", "password": "OldPassword!2026"},
            format="json",
        )
        assert login_res.status_code == 200
        assert UserSession.objects.filter(user=user).count() == 1

        _create_otp_for_user(user, EmailOTP.Purpose.PASSWORD_RESET, raw_otp="778899")
        reset_res = api_client.post(
            "/api/auth/password/reset/",
            {
                "email": "reset@northstar.test",
                "otp": "778899",
                "new_password": "BrandNewPassword!2026",
                "confirm_password": "BrandNewPassword!2026",
            },
            format="json",
        )
        assert reset_res.status_code == 200

        # Old session is invalidated immediately.
        assert api_client.get("/api/auth/me/").status_code == 403
        assert UserSession.objects.filter(user=user).count() == 0

        # Old password no longer works; new password succeeds.
        old_login = api_client.post(
            "/api/auth/login/",
            {"email": "reset@northstar.test", "password": "OldPassword!2026"},
            format="json",
        )
        assert old_login.status_code == 401

        new_login = api_client.post(
            "/api/auth/login/",
            {"email": "reset@northstar.test", "password": "BrandNewPassword!2026"},
            format="json",
        )
        assert new_login.status_code == 200

    def test_password_reset_rejects_wrong_and_expired_otp(self, api_client):
        user = _create_verified_user(email="badreset@northstar.test")
        _create_otp_for_user(
            user,
            EmailOTP.Purpose.PASSWORD_RESET,
            raw_otp="334455",
            minutes_valid=10,
            created_ago_seconds=0,
        )
        wrong = api_client.post(
            "/api/auth/password/reset/",
            {
                "email": "badreset@northstar.test",
                "otp": "111111",
                "new_password": "BrandNewPassword!2026",
                "confirm_password": "BrandNewPassword!2026",
            },
            format="json",
        )
        assert wrong.status_code == 400
        assert wrong.data["code"] == "OTP_INVALID"

        EmailOTP.objects.filter(user=user).update(
            expires_at=timezone.now() - timedelta(seconds=1)
        )
        expired = api_client.post(
            "/api/auth/password/reset/",
            {
                "email": "badreset@northstar.test",
                "otp": "334455",
                "new_password": "BrandNewPassword!2026",
                "confirm_password": "BrandNewPassword!2026",
            },
            format="json",
        )
        assert expired.status_code == 400
        assert expired.data["code"] == "OTP_EXPIRED"

    def test_branded_email_tasks_render_html_and_text(self, settings):
        settings.EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
        mail.outbox.clear()

        send_verification_otp_email.run(
            "user-1", "alice@northstar.test", "Alice Rao", "482910", 10
        )
        send_password_reset_otp_email.run(
            "user-1", "alice@northstar.test", "Alice Rao", "910283", 10
        )

        assert len(mail.outbox) == 2
        assert "482910" in mail.outbox[0].body
        assert "NORTHSTAR" in mail.outbox[0].alternatives[0][0]
        assert "910283" in mail.outbox[1].body
        assert "Password Reset" in mail.outbox[1].alternatives[0][0]
