from concurrent.futures import ThreadPoolExecutor

import pytest

from conftest import PROFILES


def test_registration_round_trip(client):
    result = client.post("/register-business", json=PROFILES[0])
    assert result.status_code == 200
    assert client.get("/businesses").json() == [dict(PROFILES[0], id=result.json()["id"])]


@pytest.mark.parametrize("change", [{"collaboration_goal": None}, {"business_description": "AB"},
                                    {"business_name": "  "}, {"industry": "a" * 101}, {"location": " x "}])
def test_input_validation(client, change):
    assert client.post("/register-business", json=PROFILES[0] | change).status_code == 422


def test_missing_input(client):
    assert client.post("/register-business", json={}).status_code == 422


def test_duplicate_registration(client, db):
    from sqlalchemy import select
    from app.database.models import EngagementCount
    with ThreadPoolExecutor(2) as pool:
        records = list(pool.map(lambda _: client.post("/register-business", json=PROFILES[0]).json(), range(2)))
    assert records[0]["id"] == records[1]["id"]
    assert client.post("/register-business", json=PROFILES[0] | {"business_name": "qa  crumb BAKERY",
        "target_audience": "Young photographers"}).status_code == 409
    assert len(client.get("/businesses").json()) == 1
    assert db.scalar(select(EngagementCount.count).where(EngagementCount.event == "business_registered")) == 1


def test_punctuation_is_stored_as_text(client):
    name = "QA O'Brien -- & Co."
    assert client.post("/register-business", json=PROFILES[0] | {"business_name": name}).json()["business_name"] == name
    assert len(client.get("/businesses").json()) == 1
