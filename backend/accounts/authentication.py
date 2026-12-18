from rest_framework.authentication import SessionAuthentication


class EpochSessionAuthentication(SessionAuthentication):
    """Session auth enforcing CSRF and matching the user's current session epoch."""

    def authenticate(self, request):
        result = super().authenticate(request)
        if result is None:
            return None

        user, auth = result
        session_epoch = request.session.get("auth_epoch")
        if session_epoch is None or int(session_epoch) != int(user.session_epoch):
            # Session was revoked (e.g. password reset or sign-out-all).
            request.session.flush()
            return None
        return (user, auth)
