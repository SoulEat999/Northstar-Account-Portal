from rest_framework.permissions import BasePermission


class IsAuthenticatedAndVerified(BasePermission):
    """Allow access only to authenticated, active users with verified emails."""

    message = "Email verification is required to access this resource."

    def has_permission(self, request, view) -> bool:
        user = getattr(request, "user", None)
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.is_email_verified
        )
