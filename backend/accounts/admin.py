from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import EmailOTP, User, UserSession


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ["-date_joined"]
    list_display = [
        "email",
        "full_name",
        "is_email_verified",
        "is_active",
        "is_staff",
        "date_joined",
        "last_login",
    ]
    list_filter = ["is_email_verified", "is_active", "is_staff"]
    search_fields = ["email", "full_name"]
    readonly_fields = ["id", "date_joined", "last_login", "email_verified_at", "password_updated_at"]
    fieldsets = (
        (None, {"fields": ("id", "email", "password")}),
        ("Account info", {"fields": ("full_name", "is_email_verified", "email_verified_at")}),
        ("Permissions", {"fields": ("is_active", "is_staff", "is_superuser", "groups", "user_permissions")}),
        ("Security & timestamps", {"fields": ("session_epoch", "date_joined", "last_login", "password_updated_at")}),
    )
    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": ("email", "full_name", "password1", "password2", "is_email_verified"),
            },
        ),
    )


@admin.register(EmailOTP)
class EmailOTPAdmin(admin.ModelAdmin):
    list_display = ["user", "purpose", "attempts", "expires_at", "consumed_at", "invalidated_at", "created_at"]
    list_filter = ["purpose"]
    search_fields = ["user__email"]
    readonly_fields = ["id", "user", "purpose", "otp_hash", "expires_at", "attempts", "consumed_at", "invalidated_at", "created_at"]


@admin.register(UserSession)
class UserSessionAdmin(admin.ModelAdmin):
    list_display = ["user", "ip_address", "created_at", "last_seen_at"]
    search_fields = ["user__email", "ip_address"]
    readonly_fields = ["id", "user", "session_key", "user_agent", "ip_address", "created_at", "last_seen_at"]
