from rest_framework import status
from rest_framework.exceptions import (
    APIException,
    AuthenticationFailed,
    NotAuthenticated,
    PermissionDenied,
    Throttled,
    ValidationError,
)
from rest_framework.response import Response
from rest_framework.views import exception_handler


def _extract_first_message(detail) -> str:
    if isinstance(detail, str):
        return detail
    if isinstance(detail, list) and detail:
        return _extract_first_message(detail[0])
    if isinstance(detail, dict):
        if "non_field_errors" in detail:
            return _extract_first_message(detail["non_field_errors"])
        for value in detail.values():
            return _extract_first_message(value)
    return "The request could not be completed."


def custom_exception_handler(exc, context):
    """Wrap DRF errors into a consistent JSON envelope without leaking internals."""
    response = exception_handler(exc, context)
    if response is None:
        return None

    errors = None
    code = "REQUEST_ERROR"
    extra: dict = {}

    if isinstance(exc, ValidationError):
        code = "VALIDATION_ERROR"
        if isinstance(response.data, dict):
            errors = response.data
        elif isinstance(response.data, list):
            errors = {"non_field_errors": response.data}
        message = _extract_first_message(response.data)
    elif isinstance(exc, NotAuthenticated):
        code = "UNAUTHENTICATED"
        message = "Authentication is required to access this resource."
    elif isinstance(exc, AuthenticationFailed):
        code = "AUTHENTICATION_FAILED"
        message = _extract_first_message(response.data)
    elif isinstance(exc, PermissionDenied):
        code = "FORBIDDEN"
        message = _extract_first_message(response.data)
    elif isinstance(exc, Throttled):
        code = "RATE_LIMITED"
        wait = int(exc.wait) if exc.wait is not None else 60
        extra["retry_after"] = max(wait, 1)
        message = f"Too many requests. Please try again in {extra['retry_after']} seconds."
    elif isinstance(exc, APIException):
        code = getattr(exc, "default_code", "API_ERROR").upper()
        message = _extract_first_message(response.data)
    else:
        message = _extract_first_message(response.data)

    payload = {
        "success": False,
        "code": code,
        "message": message,
        **extra,
    }
    if errors is not None:
        payload["errors"] = errors

    response.data = payload
    if response.status_code == status.HTTP_429_TOO_MANY_REQUESTS and "retry_after" in extra:
        response["Retry-After"] = str(extra["retry_after"])
    return response
