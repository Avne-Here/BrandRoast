import json
from concurrent.futures import ThreadPoolExecutor

import httpx
import pytest
from sqlalchemy import select

from conftest import CAMPAIGN, PROFILES


def test_candidates_and_legacy_duplicates(client, registered, db):
    from app.database.models import Business
    db.add(Business(**(PROFILES[0] | {"business_name": " QA  Crumb Bakery "})))
    db.commit()
    result = client.get("/matches?include_campaign=false")
    assert result.headers["x-total-count"] == "1"
    m, = result.json()
    assert m["score"] == sum(m["breakdown"].values()) == 85
    assert m["business1_id"] == 1 and m["business2_id"] == 2
    assert len(m["reasons"]) == 4
    assert client.get("/matches?business_id=3&include_campaign=false").json() == [m]
    assert client.get("/matches?offset=1&include_campaign=false").json() == []


def test_insufficient_evidence(client):
    client.post("/register-business", json=PROFILES[0])
    assert client.get("/matches").json() == []
    client.post("/register-business", json=dict(business_name="QA Survey Office", industry="Surveying", location="Oslo, Norway",
        target_audience="Municipal planners", business_description="Maps underground rock formations.", collaboration_goal="Collect geological samples"))
    assert client.get("/matches").json() == []
    assert client.get("/matches?business_id=999").status_code == 404


def test_cached_campaign_and_invalidation(client, registered, db, provider):
    from app.database.models import Business, CampaignCache
    provider["raw"] = '{"User Safety":"safe"}\n' + json.dumps(CAMPAIGN)
    result = client.get("/matches")
    assert result.status_code == 200, result.text
    match, = result.json()
    assert match["campaign"] == CAMPAIGN and match["reality_check"]["resources"]
    assert len(match["fingerprint"]) == 64
    assert client.get("/campaigns/2/1").json() == match
    assert len(provider["calls"]) == 1
    old = db.get(Business, 1)
    old.business_description += " We also offer seeded rye."
    db.commit()
    assert client.get("/campaigns/1/2").json()["fingerprint"] != match["fingerprint"]
    cache = db.scalar(select(CampaignCache))
    cache.campaign = {"User Safety": "safe"}
    db.commit()
    assert client.get("/campaigns/1/2").json()["campaign"] == CAMPAIGN
    assert len(provider["calls"]) == 3


def test_concurrent_pair(client, registered, provider):
    provider["delay"] = .1
    with ThreadPoolExecutor(2) as pool:
        results = list(pool.map(client.get, ["/campaigns/1/2", "/campaigns/2/1"]))
    assert [r.status_code for r in results] == [200, 200]
    assert len(provider["calls"]) == 1


@pytest.mark.parametrize("status,raw,calls", [(401, "", 1), (429, "", 1), (503, "", 2),
                                               (200, '{"Response Safety":"safe"}', 2)])
def test_provider_failures(client, registered, db, provider, status, raw, calls):
    from app.database.models import CampaignCache
    provider.update(status=status, raw=raw)
    assert client.get("/campaigns/1/2").status_code == 502
    assert len(provider["calls"]) == calls
    assert list(db.scalars(select(CampaignCache))) == []
    assert len(client.get("/matches?include_campaign=false").json()) == 1


def test_unconfigured_provider(client, registered):
    assert "configuration" in client.get("/campaigns/1/2").json()["detail"]


def test_remote_constraint(client, provider):
    client.post("/register-business", json=PROFILES[0])
    client.post("/register-business", json=PROFILES[1] | {"location": "London, UK"})
    provider["raw"] = json.dumps(CAMPAIGN | {"campaign_idea": "Ship product bundles to the studio."})
    assert client.get("/campaigns/1/2").status_code == 502
    assert "Remote digital" in provider["calls"][0]["messages"][1]["content"]


def test_parser(app_env):
    from app.services.ai_campaign import InvalidCampaign, parse_campaign_response
    text = json.dumps(CAMPAIGN)
    for wrapper in ["prefix \n%s after", "\x60\x60\x60json\n%s\n\x60\x60\x60", '{} {"User Safety":"safe"} %s', '{bad} %s']:
        assert parse_campaign_response(wrapper % text) == CAMPAIGN
    for invalid in [text[:-1], "broken", '{"User Safety":"safe"}', False, json.dumps({"error": CAMPAIGN}),
                    json.dumps(CAMPAIGN | {"execution_plan": []}), json.dumps(CAMPAIGN | {"campaign_name": 23}),
                    json.dumps(CAMPAIGN | {"business1_benefit": " "}), json.dumps(CAMPAIGN | {"execution_plan": ["", "b", "c"]})]:
        with pytest.raises(InvalidCampaign):
            parse_campaign_response(invalid)


def test_provider_configuration_and_non_freellm_formats(app_env, monkeypatch):
    from app.services import ai_campaign as ai
    monkeypatch.setenv("ANTHROPIC_AUTH_TOKEN", "test-only")
    monkeypatch.setenv("ANTHROPIC_BASE_URL", "http://localhost:31415/v1/")
    monkeypatch.setenv("ANTHROPIC_MODEL", "auto")
    assert ai.provider_config()[:3] == ("freellm", "http://localhost:31415/v1", "auto")
    monkeypatch.setattr(ai, "PRODUCTION", True)
    with pytest.raises(ai.CampaignError):
        ai.provider_config()
    for name in ("gemini", "groq"):
        monkeypatch.setenv("AI_PROVIDER", name)
        monkeypatch.setenv(name.upper() + "_API_KEY", "test-only")
        body = {"candidates": [{"content": {"parts": [{"text": json.dumps(CAMPAIGN)}]}}]} if name == "gemini" else {
            "choices": [{"message": {"content": json.dumps(CAMPAIGN)}}]}
        def post(url, **kwargs):
            assert "test-only" not in url
            return httpx.Response(200, request=httpx.Request("POST", url), json=body)
        monkeypatch.setattr(ai.httpx, "post", post)
        assert ai.parse_campaign_response(ai.generate_with_provider(ai.provider_config(), "{}")) == CAMPAIGN


def test_share_and_referral(client, db, registered, provider):
    from app.database.models import EngagementCount
    m = client.get("/campaigns/1/2").json()
    path = "/campaigns/2/1/share"
    assert client.post(path, json={"revision": "0"*64}).status_code == 409
    r = client.post(path, json={"revision": m["share_revision"]}).json()
    assert client.post(path, json={"revision": m["share_revision"]}).json() == r
    assert client.get("/shared/" + r["token"]).json() == r["card"]
    assert set(r["card"]) == {"business1", "business2", "campaign_name", "description", "business1_benefit", "business2_benefit"}
    assert client.get("/shared/missing").status_code == 404
    assert client.post("/events", json={"event":"referral_opened", "ref":r["token"]}).status_code == 204
    assert db.scalar(select(EngagementCount.count).where(EngagementCount.referral == r["token"])) == 1
    assert client.post("/events", json={"event":"waitlist_signup"}).status_code == 422


def test_share_filters_contact(client, registered, provider):
    provider["raw"] = json.dumps(CAMPAIGN | {"business1_benefit": "Email QA at hidden@example.invalid"})
    m = client.get("/campaigns/1/2").json()
    assert client.post("/campaigns/1/2/share", json={"revision": m["share_revision"]}).status_code == 422


def test_remote_digital_pilot(client, provider):
    client.post("/register-business", json=PROFILES[0])
    client.post("/register-business", json=PROFILES[1] | {"location": "London, UK"})
    provider["raw"] = json.dumps(CAMPAIGN | {
        "campaign_idea": "Each partner publishes a newsletter introduction to the other's running tips.",
        "execution_plan": ["The bakery drafts a pre-run snack tip.", "The studio drafts a warm-up guide.",
                           "Each partner asks permission to include both tips in its next newsletter."],
        "business1_benefit": "Readers discover the bakery's snack expertise.",
        "business2_benefit": "Readers can ask the studio about its coaching approach."})
    result = client.get("/campaigns/1/2")
    assert result.status_code == 200
    assert "Remote only" in result.json()["reality_check"]["execution_scope"]


def test_changed_card_needs_new_review(client, registered, provider, db):
    from app.database.models import CampaignCache
    old = client.get("/campaigns/1/2").json()
    cache = db.scalar(select(CampaignCache))
    cache.campaign = CAMPAIGN | {"campaign_name": "Revised route"}
    db.commit()
    assert client.post("/campaigns/1/2/share", json={"revision": old["share_revision"]}).status_code == 409
