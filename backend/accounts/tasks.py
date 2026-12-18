import logging

from celery import shared_task
from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string

logger = logging.getLogger(__name__)


def _send_branded_otp_email(
    *,
    recipient_email: str,
    full_name: str,
    otp_code: str,
    expiry_minutes: int,
    subject: str,
    html_template: str,
    text_template: str,
    purpose_label: str,
) -> None:
    context = {
        "full_name": full_name,
        "recipient_email": recipient_email,
        "otp_code": otp_code,
        "expiry_minutes": expiry_minutes,
        "purpose_label": purpose_label,
        "frontend_base_url": settings.FRONTEND_BASE_URL,
    }
    text_body = render_to_string(text_template, context)
    html_body = render_to_string(html_template, context)

    message = EmailMultiAlternatives(
        subject=subject,
        body=text_body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[recipient_email],
    )
    message.attach_alternative(html_body, "text/html")
    message.send(fail_silently=False)


@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_backoff_max=60,
    retry_kwargs={"max_retries": 3},
)
def send_verification_otp_email(
    self,
    user_id: str,
    recipient_email: str,
    full_name: str,
    otp_code: str,
    expiry_minutes: int,
) -> dict:
    """Deliver a branded email-verification OTP asynchronously via SMTP."""
    _send_branded_otp_email(
        recipient_email=recipient_email,
        full_name=full_name,
        otp_code=otp_code,
        expiry_minutes=expiry_minutes,
        subject="Verify your Northstar account email",
        html_template="emails/verify_email.html",
        text_template="emails/verify_email.txt",
        purpose_label="Email Verification",
    )
    # Never log the OTP code itself.
    logger.info("Verification OTP email dispatched for user_id=%s", user_id)
    return {"status": "sent", "purpose": "email_verification", "user_id": user_id}


@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_backoff_max=60,
    retry_kwargs={"max_retries": 3},
)
def send_password_reset_otp_email(
    self,
    user_id: str,
    recipient_email: str,
    full_name: str,
    otp_code: str,
    expiry_minutes: int,
) -> dict:
    """Deliver a branded password-reset OTP asynchronously via SMTP."""
    _send_branded_otp_email(
        recipient_email=recipient_email,
        full_name=full_name,
        otp_code=otp_code,
        expiry_minutes=expiry_minutes,
        subject="Reset your Northstar account password",
        html_template="emails/password_reset.html",
        text_template="emails/password_reset.txt",
        purpose_label="Password Reset",
    )
    logger.info("Password reset OTP email dispatched for user_id=%s", user_id)
    return {"status": "sent", "purpose": "password_reset", "user_id": user_id}
