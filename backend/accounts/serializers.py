from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .models import User, normalize_email_address
from .validators import validate_full_name, validate_otp_code


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            "id",
            "full_name",
            "email",
            "is_email_verified",
            "email_verified_at",
            "date_joined",
            "last_login",
            "password_updated_at",
        ]
        read_only_fields = fields


class RegisterSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150, required=True)
    email = serializers.EmailField(max_length=254, required=True)
    password = serializers.CharField(write_only=True, required=True, style={"input_type": "password"})
    confirm_password = serializers.CharField(
        write_only=True, required=True, style={"input_type": "password"}
    )
    accept_terms = serializers.BooleanField(required=True)

    def validate_full_name(self, value: str) -> str:
        try:
            return validate_full_name(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages)

    def validate_email(self, value: str) -> str:
        normalized = normalize_email_address(value)
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError(
                "An account with this email address already exists."
            )
        return normalized

    def validate(self, attrs: dict) -> dict:
        errors: dict[str, list[str]] = {}
        if not attrs.get("accept_terms"):
            errors["accept_terms"] = [
                "You must accept the terms and conditions to register."
            ]

        password = attrs.get("password", "")
        confirm_password = attrs.get("confirm_password", "")
        if password != confirm_password:
            errors["confirm_password"] = ["Passwords do not match."]

        candidate_user = User(
            email=attrs.get("email", ""),
            full_name=attrs.get("full_name", ""),
        )
        try:
            validate_password(password, user=candidate_user)
        except DjangoValidationError as exc:
            errors["password"] = list(exc.messages)

        if errors:
            raise serializers.ValidationError(errors)
        return attrs


class VerifyEmailSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254, required=True)
    otp = serializers.CharField(required=True, max_length=6)

    def validate_email(self, value: str) -> str:
        return normalize_email_address(value)

    def validate_otp(self, value: str) -> str:
        try:
            return validate_otp_code(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages)


class ResendVerificationSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254, required=True)

    def validate_email(self, value: str) -> str:
        return normalize_email_address(value)


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254, required=True)
    password = serializers.CharField(write_only=True, required=True, style={"input_type": "password"})

    def validate_email(self, value: str) -> str:
        return normalize_email_address(value)


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254, required=True)

    def validate_email(self, value: str) -> str:
        return normalize_email_address(value)


class ResetPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254, required=True)
    otp = serializers.CharField(required=True, max_length=6)
    new_password = serializers.CharField(
        write_only=True, required=True, style={"input_type": "password"}
    )
    confirm_password = serializers.CharField(
        write_only=True, required=True, style={"input_type": "password"}
    )

    def validate_email(self, value: str) -> str:
        return normalize_email_address(value)

    def validate_otp(self, value: str) -> str:
        try:
            return validate_otp_code(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages)

    def validate(self, attrs: dict) -> dict:
        new_password = attrs.get("new_password", "")
        confirm_password = attrs.get("confirm_password", "")
        if new_password != confirm_password:
            raise serializers.ValidationError(
                {"confirm_password": ["Passwords do not match."]}
            )
        user = User.objects.filter(email__iexact=attrs.get("email", "")).first()
        candidate_user = user or User(email=attrs.get("email", ""), full_name="Account")
        try:
            validate_password(new_password, user=candidate_user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"new_password": list(exc.messages)})
        return attrs


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(
        write_only=True, required=True, style={"input_type": "password"}
    )
    new_password = serializers.CharField(
        write_only=True, required=True, style={"input_type": "password"}
    )
    confirm_password = serializers.CharField(
        write_only=True, required=True, style={"input_type": "password"}
    )

    def validate(self, attrs: dict) -> dict:
        user = self.context["user"]
        if not user.check_password(attrs["current_password"]):
            raise serializers.ValidationError(
                {"current_password": ["Current password is incorrect."]}
            )
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError(
                {"confirm_password": ["Passwords do not match."]}
            )
        if attrs["current_password"] == attrs["new_password"]:
            raise serializers.ValidationError(
                {"new_password": ["New password must be different from your current password."]}
            )
        try:
            validate_password(attrs["new_password"], user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"new_password": list(exc.messages)})
        return attrs
