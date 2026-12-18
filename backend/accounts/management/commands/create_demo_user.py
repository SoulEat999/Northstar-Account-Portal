import os

from django.core.management.base import BaseCommand
from django.utils import timezone

from accounts.models import User, normalize_email_address
from profiles.models import UserProfile


class Command(BaseCommand):
    help = "Create or update the fictitious pre-verified local demo account."

    def handle(self, *args, **options):
        if os.getenv("CREATE_DEMO_USER", "True").strip().lower() not in {
            "1",
            "true",
            "yes",
            "on",
        }:
            self.stdout.write("CREATE_DEMO_USER is disabled; skipping demo user setup.")
            return

        full_name = os.getenv("DEMO_USER_NAME", "Aanya Sharma").strip()
        email = normalize_email_address(os.getenv("DEMO_USER_EMAIL", "demo@northstar.test"))
        password = os.getenv("DEMO_USER_PASSWORD", "DemoPass!2026")

        user, created = User.objects.get_or_create(
            email=email,
            defaults={
                "full_name": full_name,
                "is_email_verified": True,
                "email_verified_at": timezone.now(),
                "is_active": True,
            },
        )
        if not created:
            user.full_name = full_name
            user.is_email_verified = True
            user.is_active = True
            if user.email_verified_at is None:
                user.email_verified_at = timezone.now()
        user.set_password(password)
        user.save()

        profile, _ = UserProfile.objects.get_or_create(user=user)
        if not profile.organization:
            profile.organization = "Northstar Labs (Demo)"
            profile.role_title = "Product Engineer"
            profile.location = "Bengaluru, India"
            profile.timezone = "Asia/Kolkata"
            profile.bio = (
                "Fictitious demo account used to demonstrate Northstar's authenticated "
                "dashboard, session controls, and profile management."
            )
            profile.save()

        action = "Created" if created else "Updated"
        self.stdout.write(
            self.style.SUCCESS(f"{action} pre-verified demo account: {email}")
        )
