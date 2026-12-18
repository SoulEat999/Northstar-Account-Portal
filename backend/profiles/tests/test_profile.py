import pytest
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import User
from profiles.models import UserProfile


@pytest.fixture(autouse=True)
def clear_cache_before_test():
    cache.clear()
    yield
    cache.clear()


@pytest.mark.django_db
class TestProfileIsolation:
    def test_user_only_sees_and_updates_own_profile(self):
        user_a = User.objects.create_user(
            email="alice@northstar.test",
            full_name="Alice Rao",
            password="StrongPassword!2026",
            is_email_verified=True,
            email_verified_at=timezone.now(),
        )
        user_b = User.objects.create_user(
            email="vikram@northstar.test",
            full_name="Vikram Iyer",
            password="StrongPassword!2026",
            is_email_verified=True,
            email_verified_at=timezone.now(),
        )
        UserProfile.objects.create(user=user_a, organization="Alpha Org", role_title="Analyst")
        UserProfile.objects.create(user=user_b, organization="Secret Beta Org", role_title="Director")

        client = APIClient(enforce_csrf_checks=False)
        client.post(
            "/api/auth/login/",
            {"email": "alice@northstar.test", "password": "StrongPassword!2026"},
            format="json",
        )

        # Query params or direct ID lookups cannot access another user's profile.
        get_res = client.get(f"/api/profile/?user_id={user_b.id}")
        assert get_res.status_code == 200
        assert get_res.data["data"]["profile"]["email"] == "alice@northstar.test"
        assert get_res.data["data"]["profile"]["organization"] == "Alpha Org"

        id_probe = client.get(f"/api/profile/{user_b.id}/")
        assert id_probe.status_code == 404

        patch_res = client.patch(
            "/api/profile/",
            {
                "id": str(user_b.id),
                "email": "vikram@northstar.test",
                "full_name": "Alice Updated",
                "organization": "Northstar Research",
                "role_title": "Lead Security Analyst",
                "location": "Pune, India",
            },
            format="json",
        )
        assert patch_res.status_code == 200
        assert patch_res.data["data"]["profile"]["email"] == "alice@northstar.test"
        assert patch_res.data["data"]["profile"]["full_name"] == "Alice Updated"

        user_b_profile = UserProfile.objects.get(user=user_b)
        assert user_b_profile.organization == "Secret Beta Org"

    def test_unverified_session_cannot_read_profile(self):
        client = APIClient(enforce_csrf_checks=False)
        res = client.get("/api/profile/")
        assert res.status_code == 403
