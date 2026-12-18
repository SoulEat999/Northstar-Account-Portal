from django.contrib import admin

from .models import UserProfile


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ["user", "organization", "role_title", "location", "updated_at"]
    search_fields = ["user__email", "organization", "role_title"]
    readonly_fields = ["user", "updated_at"]
