import re
from django.core.exceptions import ValidationError


class PasswordComplexityValidator:
    """Enforce uppercase, lowercase, digit, and special character complexity."""

    def validate(self, password: str, user=None) -> None:
        errors: list[str] = []
        if not re.search(r"[A-Z]", password):
            errors.append("Password must contain at least one uppercase letter.")
        if not re.search(r"[a-z]", password):
            errors.append("Password must contain at least one lowercase letter.")
        if not re.search(r"\d", password):
            errors.append("Password must contain at least one number.")
        if not re.search(r"[^A-Za-z0-9\s]", password):
            errors.append("Password must contain at least one special character.")
        if errors:
            raise ValidationError(errors, code="password_complexity")

    def get_help_text(self) -> str:
        return (
            "Your password must include at least one uppercase letter, one lowercase "
            "letter, one number, and one special character."
        )


def validate_full_name(value: str) -> str:
    cleaned = (value or "").strip()
    if len(cleaned) < 2:
        raise ValidationError("Full name must be at least 2 characters long.")
    if len(cleaned) > 150:
        raise ValidationError("Full name must be 150 characters or fewer.")
    if any(ch.isdigit() for ch in cleaned):
        raise ValidationError("Full name should not contain numbers.")
    return cleaned


def validate_otp_code(value: str) -> str:
    cleaned = (value or "").strip()
    if not re.fullmatch(r"\d{6}", cleaned):
        raise ValidationError("Verification code must be exactly 6 digits.")
    return cleaned
