from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path

from accounts.views import HealthCheckView


def json_not_found(request, exception=None):
    return JsonResponse(
        {
            "success": False,
            "code": "NOT_FOUND",
            "message": "The requested resource was not found.",
        },
        status=404,
    )


def json_server_error(request):
    return JsonResponse(
        {
            "success": False,
            "code": "INTERNAL_SERVER_ERROR",
            "message": "An unexpected error occurred. Please try again later.",
        },
        status=500,
    )


handler404 = "config.urls.json_not_found"
handler500 = "config.urls.json_server_error"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", HealthCheckView.as_view(), name="health-check"),
    path("api/auth/", include("accounts.urls")),
    path("api/profile/", include("profiles.urls")),
]
