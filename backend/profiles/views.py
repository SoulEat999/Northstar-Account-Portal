from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAuthenticatedAndVerified
from accounts.services import count_active_user_sessions

from .models import UserProfile
from .serializers import ProfileSerializer


class CurrentUserProfileView(APIView):
    """Retrieve or update the currently authenticated user's own profile."""

    permission_classes = [IsAuthenticatedAndVerified]

    def _get_profile(self, user) -> UserProfile:
        profile, _ = UserProfile.objects.select_related("user").get_or_create(user=user)
        return profile

    def get(self, request):
        profile = self._get_profile(request.user)
        active_sessions = count_active_user_sessions(request.user)
        return Response(
            {
                "success": True,
                "data": {
                    "profile": ProfileSerializer(profile).data,
                    "security": {
                        "active_sessions": active_sessions,
                        "session_cookie_httponly": True,
                        "csrf_protected": True,
                        "otp_protection": "HMAC-SHA256 hashed, 10m expiry, single-use",
                    },
                },
            }
        )

    def patch(self, request):
        profile = self._get_profile(request.user)
        serializer = ProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(
            {
                "success": True,
                "message": "Profile updated successfully.",
                "data": {"profile": serializer.data},
            }
        )
