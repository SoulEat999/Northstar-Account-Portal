from django.urls import path

from .views import CurrentUserProfileView

urlpatterns = [
    path("", CurrentUserProfileView.as_view(), name="profile-detail"),
]
