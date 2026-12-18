import logging

from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.core.cache import cache
from django.db import IntegrityError, connection, transaction
from django.middleware.csrf import get_token
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from profiles.models import UserProfile

from .models import EmailOTP, User
from .permissions import IsAuthenticatedAndVerified
from .rate_limit import check_cooldown, check_rate_limit, get_client_ip
from .serializers import (
    ChangePasswordSerializer,
    ForgotPasswordSerializer,
    LoginSerializer,
    RegisterSerializer,
    ResendVerificationSerializer,
    ResetPasswordSerializer,
    UserSerializer,
    VerifyEmailSerializer,
)
from .services import (
    count_active_user_sessions,
    dispatch_otp_email,
    issue_otp,
    record_user_session,
    remove_user_session,
    revoke_all_user_sessions,
    verify_and_consume_otp,
)
from .tasks import send_password_reset_otp_email, send_verification_otp_email

logger = logging.getLogger(__name__)


def _rate_limited_response(message: str, retry_after: int) -> Response:
    response = Response(
        {
            "success": False,
            "code": "RATE_LIMITED",
            "message": message,
            "retry_after": retry_after,
        },
        status=status.HTTP_429_TOO_MANY_REQUESTS,
    )
    response["Retry-After"] = str(retry_after)
    return response


class HealthCheckView(APIView):
    """Lightweight readiness probe verifying database and cache connectivity."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        db_ok = True
        cache_ok = True
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                cursor.fetchone()
        except Exception:
            db_ok = False

        try:
            cache.set("northstar_health_ping", "ok", timeout=10)
            cache_ok = cache.get("northstar_health_ping") == "ok"
        except Exception:
            cache_ok = False

        healthy = db_ok and cache_ok
        return Response(
            {
                "success": healthy,
                "status": "ok" if healthy else "degraded",
                "services": {
                    "database": "ok" if db_ok else "error",
                    "cache": "ok" if cache_ok else "error",
                },
            },
            status=status.HTTP_200_OK if healthy else status.HTTP_503_SERVICE_UNAVAILABLE,
        )


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CSRFTokenView(APIView):
    """Issue a CSRF cookie and return the token for same-origin API requests."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        token = get_token(request)
        return Response(
            {
                "success": True,
                "data": {"csrfToken": token},
            }
        )


class RegisterView(APIView):
    """Register a new unverified user and queue a 6-digit email OTP."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        ip = get_client_ip(request)
        ip_rl = check_rate_limit(
            "register_ip",
            ip,
            settings.REGISTER_RATE_LIMIT_IP,
            settings.REGISTER_RATE_LIMIT_WINDOW_SECONDS,
        )
        if not ip_rl.allowed:
            return _rate_limited_response(
                "Too many registration attempts. Please try again later.",
                ip_rl.retry_after,
            )

        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        try:
            with transaction.atomic():
                user = User.objects.create_user(
                    email=data["email"],
                    full_name=data["full_name"],
                    password=data["password"],
                    is_email_verified=False,
                )
                UserProfile.objects.create(user=user)
                otp_result = issue_otp(
                    user,
                    EmailOTP.Purpose.EMAIL_VERIFICATION,
                    enforce_cooldown=False,
                )
        except IntegrityError:
            return Response(
                {
                    "success": False,
                    "code": "VALIDATION_ERROR",
                    "message": "An account with this email address already exists.",
                    "errors": {
                        "email": ["An account with this email address already exists."]
                    },
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        email_queued = False
        if otp_result.ok and otp_result.raw_otp:
            # Dispatch asynchronously after the DB transaction commits.
            email_queued = dispatch_otp_email(
                send_verification_otp_email, user, otp_result.raw_otp
            )

        message = (
            "Account created! We sent a 6-digit verification code to your email address."
            if email_queued
            else (
                "Account created, but we could not queue the verification email right now. "
                "Please use 'Resend code' in a moment."
            )
        )
        return Response(
            {
                "success": True,
                "message": message,
                "data": {
                    "email": user.email,
                    "full_name": user.full_name,
                    "is_email_verified": user.is_email_verified,
                    "email_queued": email_queued,
                    "otp_expires_in_seconds": settings.OTP_EXPIRY_MINUTES * 60,
                    "resend_cooldown_seconds": settings.OTP_RESEND_COOLDOWN_SECONDS,
                },
            },
            status=status.HTTP_201_CREATED,
        )


class VerifyEmailView(APIView):
    """Verify a user's email address using a hashed single-use 6-digit OTP."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        ip = get_client_ip(request)
        ip_rl = check_rate_limit(
            "verify_otp_ip",
            ip,
            settings.VERIFY_OTP_RATE_LIMIT_IP,
            settings.VERIFY_OTP_RATE_LIMIT_WINDOW_SECONDS,
        )
        if not ip_rl.allowed:
            return _rate_limited_response(
                "Too many verification attempts. Please try again later.",
                ip_rl.retry_after,
            )

        serializer = VerifyEmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        raw_otp = serializer.validated_data["otp"]

        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user is None:
            return Response(
                {
                    "success": False,
                    "code": "OTP_INVALID",
                    "message": "Invalid verification code or email address.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if user.is_email_verified:
            return Response(
                {
                    "success": True,
                    "message": "Your email address is already verified. You can sign in now.",
                    "data": {"email": user.email, "is_email_verified": True},
                },
                status=status.HTTP_200_OK,
            )

        result = verify_and_consume_otp(
            user,
            EmailOTP.Purpose.EMAIL_VERIFICATION,
            raw_otp,
            mark_email_verified=True,
        )
        if not result.ok:
            payload = {
                "success": False,
                "code": result.code,
                "message": result.message,
            }
            if result.attempts_remaining is not None:
                payload["attempts_remaining"] = result.attempts_remaining
            return Response(payload, status=status.HTTP_400_BAD_REQUEST)

        return Response(
            {
                "success": True,
                "message": "Email verified successfully. You can now sign in to your account.",
                "data": {"email": user.email, "is_email_verified": True},
            },
            status=status.HTTP_200_OK,
        )


class ResendVerificationView(APIView):
    """Issue a replacement verification OTP with a 60-second cooldown."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        ip = get_client_ip(request)
        ip_rl = check_rate_limit(
            "resend_otp_ip",
            ip,
            settings.RESEND_OTP_RATE_LIMIT_IP,
            settings.RESEND_OTP_RATE_LIMIT_WINDOW_SECONDS,
        )
        if not ip_rl.allowed:
            return _rate_limited_response(
                "Too many resend requests. Please try again later.",
                ip_rl.retry_after,
            )

        serializer = ResendVerificationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]

        # Enforce a uniform per-email cooldown regardless of account existence
        # to reduce account enumeration while keeping UX countdowns consistent.
        cd = check_cooldown(
            "resend_verification_email",
            email,
            settings.OTP_RESEND_COOLDOWN_SECONDS,
        )
        if not cd.allowed:
            return _rate_limited_response(
                f"Please wait {cd.retry_after} seconds before requesting another code.",
                cd.retry_after,
            )

        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user is not None and not user.is_email_verified:
            otp_result = issue_otp(
                user,
                EmailOTP.Purpose.EMAIL_VERIFICATION,
                enforce_cooldown=True,
            )
            if not otp_result.ok:
                return _rate_limited_response(
                    otp_result.message,
                    otp_result.retry_after,
                )
            if otp_result.raw_otp:
                dispatch_otp_email(
                    send_verification_otp_email, user, otp_result.raw_otp
                )

        return Response(
            {
                "success": True,
                "message": (
                    "If an unverified account exists for that email address, "
                    "a new 6-digit verification code has been sent."
                ),
                "data": {
                    "resend_cooldown_seconds": settings.OTP_RESEND_COOLDOWN_SECONDS,
                },
            },
            status=status.HTTP_200_OK,
        )


class LoginView(APIView):
    """Authenticate a verified user and create an HttpOnly server-side session."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        password = serializer.validated_data["password"]

        ip = get_client_ip(request)
        ip_rl = check_rate_limit(
            "login_ip",
            ip,
            settings.LOGIN_RATE_LIMIT_IP,
            settings.LOGIN_RATE_LIMIT_WINDOW_SECONDS,
        )
        if not ip_rl.allowed:
            return _rate_limited_response(
                "Too many sign-in attempts from this network. Please try again later.",
                ip_rl.retry_after,
            )

        email_rl = check_rate_limit(
            "login_email",
            email,
            settings.LOGIN_RATE_LIMIT_EMAIL,
            settings.LOGIN_RATE_LIMIT_WINDOW_SECONDS,
        )
        if not email_rl.allowed:
            return _rate_limited_response(
                "Too many sign-in attempts for this account. Please try again later.",
                email_rl.retry_after,
            )

        user = authenticate(request=request, email=email, password=password)
        if user is None:
            return Response(
                {
                    "success": False,
                    "code": "INVALID_CREDENTIALS",
                    "message": "Invalid email address or password.",
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if not user.is_email_verified:
            return Response(
                {
                    "success": False,
                    "code": "EMAIL_NOT_VERIFIED",
                    "message": (
                        "Please verify your email address before signing in. "
                        "Enter your 6-digit OTP or request a new code."
                    ),
                    "data": {"email": user.email},
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        # Rotate session key on login (fixation protection) via Django login().
        login(request, user)
        request.session["auth_epoch"] = int(user.session_epoch)
        record_user_session(user, request)
        # Rotate CSRF token on privilege elevation.
        get_token(request)

        return Response(
            {
                "success": True,
                "message": "Signed in successfully.",
                "data": {"user": UserSerializer(user).data},
            },
            status=status.HTTP_200_OK,
        )


class LogoutView(APIView):
    """Invalidate the current server-side session and clear cookies."""

    permission_classes = [AllowAny]

    def post(self, request):
        session_key = request.session.session_key
        remove_user_session(session_key)
        logout(request)

        response = Response(
            {
                "success": True,
                "message": "You have been signed out.",
            },
            status=status.HTTP_200_OK,
        )
        response.delete_cookie(
            settings.SESSION_COOKIE_NAME,
            path="/",
            samesite=settings.SESSION_COOKIE_SAMESITE,
        )
        return response


class MeView(APIView):
    """Return the currently authenticated, verified user's account details."""

    permission_classes = [IsAuthenticatedAndVerified]

    def get(self, request):
        active_sessions = count_active_user_sessions(request.user)
        return Response(
            {
                "success": True,
                "data": {
                    "user": UserSerializer(request.user).data,
                    "security": {
                        "active_sessions": active_sessions,
                        "session_cookie_httponly": settings.SESSION_COOKIE_HTTPONLY,
                        "csrf_protected": True,
                        "session_backend": "Redis-cached PostgreSQL sessions",
                    },
                },
            }
        )


class ForgotPasswordView(APIView):
    """Initiate password reset OTP delivery without leaking account existence."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        ip = get_client_ip(request)
        ip_rl = check_rate_limit(
            "forgot_ip",
            ip,
            settings.PASSWORD_FORGOT_RATE_LIMIT_IP,
            settings.PASSWORD_FORGOT_RATE_LIMIT_WINDOW_SECONDS,
        )
        if not ip_rl.allowed:
            return _rate_limited_response(
                "Too many password reset requests. Please try again later.",
                ip_rl.retry_after,
            )

        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]

        email_rl = check_rate_limit(
            "forgot_email",
            email,
            settings.PASSWORD_FORGOT_RATE_LIMIT_EMAIL,
            settings.PASSWORD_FORGOT_RATE_LIMIT_WINDOW_SECONDS,
        )
        # Do NOT reveal whether the email exists or hit cooldown/rate limits per account.
        if email_rl.allowed:
            user = User.objects.filter(email__iexact=email, is_active=True).first()
            if user is not None:
                otp_result = issue_otp(
                    user,
                    EmailOTP.Purpose.PASSWORD_RESET,
                    enforce_cooldown=True,
                )
                if otp_result.ok and otp_result.raw_otp:
                    dispatch_otp_email(
                        send_password_reset_otp_email, user, otp_result.raw_otp
                    )

        return Response(
            {
                "success": True,
                "message": (
                    "If an account exists for that email address, we have sent a "
                    "6-digit password reset code. Check your inbox and spam folder."
                ),
                "data": {
                    "otp_expires_in_seconds": settings.OTP_EXPIRY_MINUTES * 60,
                    "resend_cooldown_seconds": settings.OTP_RESEND_COOLDOWN_SECONDS,
                },
            },
            status=status.HTTP_200_OK,
        )


class ResetPasswordView(APIView):
    """Validate reset OTP, update password securely, and revoke existing sessions."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        ip = get_client_ip(request)
        ip_rl = check_rate_limit(
            "reset_otp_ip",
            ip,
            settings.VERIFY_OTP_RATE_LIMIT_IP,
            settings.VERIFY_OTP_RATE_LIMIT_WINDOW_SECONDS,
        )
        if not ip_rl.allowed:
            return _rate_limited_response(
                "Too many password reset attempts. Please try again later.",
                ip_rl.retry_after,
            )

        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        raw_otp = serializer.validated_data["otp"]
        new_password = serializer.validated_data["new_password"]

        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user is None:
            return Response(
                {
                    "success": False,
                    "code": "OTP_INVALID",
                    "message": "Invalid email address or reset code.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        result = verify_and_consume_otp(
            user,
            EmailOTP.Purpose.PASSWORD_RESET,
            raw_otp,
            mark_email_verified=False,
        )
        if not result.ok:
            payload = {
                "success": False,
                "code": result.code,
                "message": result.message,
            }
            if result.attempts_remaining is not None:
                payload["attempts_remaining"] = result.attempts_remaining
            return Response(payload, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            user.set_password(new_password)
            user.password_updated_at = timezone.now()
            user.save(update_fields=["password", "password_updated_at", "updated_at"])
            revoke_all_user_sessions(user, exclude_session_key=None)

        return Response(
            {
                "success": True,
                "message": (
                    "Your password has been reset successfully. "
                    "All previous sessions have been signed out; please sign in with your new password."
                ),
            },
            status=status.HTTP_200_OK,
        )


class ChangePasswordView(APIView):
    """Change password for an authenticated user and revoke other sessions."""

    permission_classes = [IsAuthenticatedAndVerified]

    def post(self, request):
        serializer = ChangePasswordSerializer(
            data=request.data,
            context={"user": request.user},
        )
        serializer.is_valid(raise_exception=True)

        user = request.user
        current_key = request.session.session_key
        with transaction.atomic():
            user.set_password(serializer.validated_data["new_password"])
            user.password_updated_at = timezone.now()
            user.save(update_fields=["password", "password_updated_at", "updated_at"])
            revoked = revoke_all_user_sessions(user, exclude_session_key=current_key)

        return Response(
            {
                "success": True,
                "message": "Password updated successfully.",
                "data": {
                    "password_updated_at": user.password_updated_at,
                    "revoked_other_sessions": revoked,
                },
            }
        )


class RevokeOtherSessionsView(APIView):
    """Sign out all sessions belonging to the current user except the current one."""

    permission_classes = [IsAuthenticatedAndVerified]

    def post(self, request):
        current_key = request.session.session_key
        revoked = revoke_all_user_sessions(request.user, exclude_session_key=current_key)
        return Response(
            {
                "success": True,
                "message": (
                    f"Signed out {revoked} other session{'s' if revoked != 1 else ''}."
                    if revoked > 0
                    else "No other active sessions were found."
                ),
                "data": {
                    "revoked_sessions": revoked,
                    "active_sessions": count_active_user_sessions(request.user),
                },
            }
        )
