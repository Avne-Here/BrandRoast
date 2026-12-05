from sqlalchemy import func, select


def test_legacy_rows_remain_readable(client, db, registered, provider):
    from app.database.audit import inspect_data
    from app.database.models import Business, CampaignCache
    from conftest import PROFILES
    duplicate = Business(**(PROFILES[0] | {"business_name": "QA  Crumb Bakery"}))
    incomplete = Business(**(PROFILES[1] | {"business_name": "Older profile", "target_audience": "", "collaboration_goal": ""}))
    db.add_all([duplicate, incomplete])
    db.commit()
    assert len(client.get("/businesses").json()) == 4
    assert client.get(f"/campaigns/2/{duplicate.id}").json()["business1_id"] == 1
    assert client.get("/campaigns/1/2").status_code == 200
    assert db.scalar(select(func.count()).select_from(CampaignCache)) == 1
    audit = inspect_data(db)
    assert audit["duplicate_profile_rows"] == audit["incomplete_or_invalid_profiles"] == 1
    assert audit["businesses"] == 4 and audit["outdated_or_ineligible_cache_rows"] == 0


def test_limits_keep_registration_available_to_other_visitors(client):
    from app.limits import TrafficLimits
    limiter = TrafficLimits()
    assert all(limiter.allowed(("a", "register"), 3) for _ in range(3))
    assert not limiter.allowed(("a", "register"), 3)
    assert limiter.allowed(("b", "register"), 3)


def test_broad_location_does_not_support_physical_plan(app_env):
    from types import SimpleNamespace
    from app.services.matchmaking import shared_market
    for city in ("Canada", "Portugal", "", "Pune"):
        b = SimpleNamespace(location=city)
        assert not shared_market(b, b)
