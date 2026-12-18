import hashlib
import hmac
import logging
import math
import secrets
from dataclasses import dataclass
from datetime import timedelta

from django.conf import settings
from django.contrib.sessions.models import Session
from django.db import transaction
from django.db.models import F
from django.utils import timezone

from .models import EmailOTP, User, UserSession

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class OTPIssueResult:
    ok: bool
    raw_otp: str | None = None
    otp_record: EmailOTP | None = None
    retry_after: int = 0
    message: str = ""


@dataclass(frozen=True)
class OTPVerifyResult:
    ok: bool
    code: str
    message: str
    attempts_remaining: int | None = None
    otp_record: EmailOTP | None = None


def generate_otp_code() -> str:
    """Generate a cryptographically secure 6-digit numeric OTP."""
    return f"{secrets.randbelow(1_000_000):06d}"


def hash_otp(user_id: str, purpose: str, raw_otp: str) -> str:
    """Hash an OTP with HMAC-SHA256 bound to user_id and purpose."""
    key = settings.OTP_HASH_KEY.encode("utf-8")
    message = f"northstar-otp-v1:{user_id}:{purpose}:{raw_otp.strip()}".encode("utf-8")
    return hmac.new(key, message, hashlib.sha256).hexdigest()


def verify_otp_hash(user_id: str, purpose: str, raw_otp: str, expected_hash: str) -> bool:
    computed = hash_otp(user_id, purpose, raw_otp)
    return hmac.compare_digest(computed, expected_hash)


def issue_otp(user: User, purpose: str, enforce_cooldown: bool = True) -> OTPIssueResult:
    """Atomically invalidate prior active OTPs and create a newly hashed OTP."""
    now = timezone.now()
    cooldown_seconds = settings.OTP_RESEND_COOLDOWN_SECONDS
    expiry_minutes = settings.OTP_EXPIRY_MINUTES

    with transaction.atomic():
        locked_user = User.objects.select_for_update().get(pk=user.pk)

        if enforce_cooldown:
            latest = (
                EmailOTP.objects.filter(user=locked_user, purpose=purpose)
                .order_by("-created_at")
                .first()
            )
            if latest is not None:
                elapsed = (now - latest.created_at).total_seconds()
                if elapsed < cooldown_seconds:
                    retry_after = max(1, math.ceil(cooldown_seconds - elapsed))
                    return OTPIssueResult(
                        ok=False,
                        retry_after=retry_after,
                        message=(
                            f"Please wait {retry_after} seconds before requesting "
                            "another verification code."
                        ),
                    )

        # Invalidate any previously active OTPs for the same user and purpose.
        EmailOTP.objects.filter(
            user=locked_user,
            purpose=purpose,
            consumed_at__isnull=True,
            invalidated_at__isnull=True,
        ).update(invalidated_at=now)

        raw_otp = generate_otp_code()
        otp_hash = hash_otp(str(locked_user.id), purpose, raw_otp)
        otp_record = EmailOTP.objects.create(
            user=locked_user,
            purpose=purpose,
            otp_hash=otp_hash,
            expires_at=now + timedelta(minutes=expiry_minutes),
            attempts=0,
            created_at=now,
        )

    return OTPIssueResult(
        ok=True,
        raw_otp=raw_otp,
        otp_record=otp_record,
        message="Verification code generated.",
    )


def verify_and_consume_otp(
    user: User,
    purpose: str,
    raw_otp: str,
    *,
    mark_email_verified: bool = False,
) -> OTPVerifyResult:
    """Validate and consume the latest active OTP with row-level locking."""
    now = timezone.now()
    max_attempts = settings.OTP_MAX_ATTEMPTS

    with transaction.atomic():
        locked_user = User.objects.select_for_update().get(pk=user.pk)
        otp_record = (
            EmailOTP.objects.select_for_update()
            .filter(user=locked_user, purpose=purpose)
            .order_by("-created_at")
            .first()
        )

        if otp_record is None:
            return OTPVerifyResult(
                ok=False,
                code="OTP_NOT_FOUND",
                message="No active verification code found. Please request a new code.",
            )

        if otp_record.consumed_at is not None:
            return OTPVerifyResult(
                ok=False,
                code="OTP_ALREADY_USED",
                message="This code has already been used. Please request a new code.",
            )

        if otp_record.invalidated_at is not None:
            if otp_record.attempts >= max_attempts:
                return OTPVerifyResult(
                    ok=False,
                    code="OTP_MAX_ATTEMPTS",
                    message=(
                        "Maximum verification attempts exceeded. "
                        "Please request a new code."
                    ),
                    attempts_remaining=0,
                )
            return OTPVerifyResult(
                ok=False,
                code="OTP_INVALIDATED",
                message="This code is no longer valid. Please request a new code.",
            )

        if now >= otp_record.expires_at:
            otp_record.invalidated_at = now
            otp_record.save(update_fields=["invalidated_at"])
            return OTPVerifyResult(
                ok=False,
                code="OTP_EXPIRED",
                message="This code has expired. Please request a new code.",
            )

        if otp_record.attempts >= max_attempts:
            otp_record.invalidated_at = now
            otp_record.save(update_fields=["invalidated_at"])
            return OTPVerifyResult(
                ok=False,
                code="OTP_MAX_ATTEMPTS",
                message=(
                    "Maximum verification attempts exceeded. Please request a new code."
                ),
                attempts_remaining=0,
            )

        if not verify_otp_hash(str(locked_user.id), purpose, raw_otp, otp_record.otp_hash):
            otp_record.attempts += 1
            fields_to_update = ["attempts"]
            remaining = max(0, max_attempts - otp_record.attempts)
            if otp_record.attempts >= max_attempts:
                otp_record.invalidated_at = now
                fields_to_update.append("invalidated_at")
                otp_record.save(update_fields=fields_to_update)
                return OTPVerifyResult(
                    ok=False,
                    code="OTP_MAX_ATTEMPTS",
                    message=(
                        "Incorrect code. Maximum verification attempts exceeded; "
                        "please request a new code."
                    ),
                    attempts_remaining=0,
                )

            otp_record.save(update_fields=fields_to_update)
            return OTPVerifyResult(
                ok=False,
                code="OTP_INVALID",
                message=(
                    f"Incorrect verification code. {remaining} "
                    f"attempt{'s' if remaining != 1 else ''} remaining."
                ),
                attempts_remaining=remaining,
            )

        # Success: consume OTP atomically.
        otp_record.consumed_at = now
        otp_record.save(update_fields=["consumed_at"])

        if mark_email_verified and not locked_user.is_email_verified:
            locked_user.is_email_verified = True
            locked_user.email_verified_at = now
            locked_user.save(update_fields=["is_email_verified", "email_verified_at"])

        return OTPVerifyResult(
            ok=True,
            code="OTP_VERIFIED",
            message="Code verified successfully.",
            otp_record=otp_record,
        )


def dispatch_otp_email(task_func, user: User, raw_otp: str) -> bool:
    """Queue an OTP email via Celery without blocking or failing the HTTP request."""
    user_id = str(user.id)
    email = user.email
    full_name = user.full_name
    expiry_minutes = settings.OTP_EXPIRY_MINUTES

    try:
        task_func.delay(user_id, email, full_name, raw_otp, expiry_minutes)
        return True
    except Exception:
        logger.exception("Failed to enqueue OTP email task for user_id=%s", user_id)
        return False


def record_user_session(user: User, request) -> None:
    """Track an authenticated session key for dashboard visibility and revocation."""
    if not request.session.session_key:
        request.session.save()
    session_key = request.session.session_key
    user_agent = (request.META.get("HTTP_USER_AGENT", "") or "")[:255]
    ip_address = request.META.get("HTTP_X_FORWARDED_FOR", "").split(",")[0].strip() or (
        request.META.get("REMOTE_ADDR") or None
    )
    if ip_address and ip_address == "unknown":
        ip_address = None

    UserSession.objects.update_or_create(
        session_key=session_key,
        defaults={
            "user": user,
            "user_agent": user_agent,
            "ip_address": ip_address,
            "last_seen_at": timezone.now(),
        },
    )


def remove_user_session(session_key: str | None) -> None:
    if session_key:
        UserSession.objects.filter(session_key=session_key).delete()


def revoke_all_user_sessions(user: User, exclude_session_key: str | None = None) -> int:
    """Invalidate tracked sessions and bump session_epoch when revoking all."""
    qs = UserSession.objects.filter(user=user)
    if exclude_session_key:
        qs = qs.exclude(session_key=exclude_session_key)
    session_keys = list(qs.values_list("session_key", flat=True))
    revoked_count = len(session_keys)

    if session_keys:
        Session.objects.filter(session_key__in=session_keys).delete()
        qs.delete()

    if exclude_session_key is None:
        User.objects.filter(pk=user.pk).update(session_epoch=F("session_epoch") + 1)
        user.refresh_from_db(fields=["session_epoch"])

    return revoked_count


def count_active_user_sessions(user: User) -> int:
    """Count unexpired tracked sessions for the user and prune stale rows."""
    now = timezone.now()
    tracked_keys = list(
        UserSession.objects.filter(user=user).values_list("session_key", flat=True)
    )
    if not tracked_keys:
        return 0
    valid_keys = set(
        Session.objects.filter(
            session_key__in=tracked_keys,
            expire_date__gt=now,
        ).values_list("session_key", flat=True)
    )
    stale_keys = [key for key in tracked_keys if key not in valid_keys]
    if stale_keys:
        UserSession.objects.filter(session_key__in=stale_keys).delete()
    return len(valid_keys)
