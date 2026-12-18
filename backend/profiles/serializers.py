from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from accounts.validators import validate_full_name

from .models import UserProfile


class ProfileSerializer(serializers.ModelSerializer):
    """Read/write profile serializer strictly bound to the authenticated user."""

    id = serializers.UUIDField(source="user.id", read_only=True)
    full_name = serializers.CharField(source="user.full_name", max_length=150, required=False)
    email = serializers.EmailField(source="user.email", read_only=True)
    is_email_verified = serializers.BooleanField(source="user.is_email_verified", read_only=True)
    email_verified_at = serializers.DateTimeField(source="user.email_verified_at", read_only=True)
    date_joined = serializers.DateTimeField(source="user.date_joined", read_only=True)
    last_login = serializers.DateTimeField(source="user.last_login", read_only=True)
    password_updated_at = serializers.DateTimeField(source="user.password_updated_at", read_only=True)

    class Meta:
        model = UserProfile
        fields = [
            "id",
            "full_name",
            "email",
            "is_email_verified",
            "email_verified_at",
            "date_joined",
            "last_login",
            "password_updated_at",
            "organization",
            "role_title",
            "location",
            "timezone",
            "bio",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "email",
            "is_email_verified",
            "email_verified_at",
            "date_joined",
            "last_login",
            "password_updated_at",
            "updated_at",
        ]

    def validate_full_name(self, value: str) -> str:
        try:
            return validate_full_name(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages)

    def validate_organization(self, value: str) -> str:
        return value.strip()

    def validate_role_title(self, value: str) -> str:
        return value.strip()

    def validate_location(self, value: str) -> str:
        return value.strip()

    def validate_timezone(self, value: str) -> str:
        return value.strip() or "UTC"

    def validate_bio(self, value: str) -> str:
        return value.strip()

    def update(self, instance: UserProfile, validated_data: dict) -> UserProfile:
        user_data = validated_data.pop("user", None)
        if user_data and "full_name" in user_data:
            instance.user.full_name = user_data["full_name"]
            instance.user.save(update_fields=["full_name", "updated_at"])

        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.save()
        return instance
