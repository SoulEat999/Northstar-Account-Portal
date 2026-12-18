from django.conf import settings
from django.db import models


class UserProfile(models.Model):
    """Extended profile data strictly scoped 1:1 to a single User account."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="profile",
        primary_key=True,
    )
    organization = models.CharField(max_length=120, blank=True, default="")
    role_title = models.CharField(max_length=120, blank=True, default="")
    location = models.CharField(max_length=120, blank=True, default="")
    timezone = models.CharField(max_length=64, blank=True, default="UTC")
    bio = models.TextField(max_length=500, blank=True, default="")
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "profiles_user_profile"

    def __str__(self) -> str:
        return f"Profile({self.user_id})"
