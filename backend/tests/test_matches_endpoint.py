import pytest
import httpx
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
import json
from unittest.mock import patch, MagicMock

from main import app
from app.database.connection import get_db, DATABASE_URL, engine
from app.database.models import Business, CampaignCache
from app.routers.matches import router
from app.services.matchmaking import generate_business_pairs
from app.services.ai_campaign import generate_ai_campaign

# Mock Gemini API call
def mock_gemini_client():
    mock_client = MagicMock()
    mock_response = MagicMock()
    mock_response.parsed = None
    mock_client.models.generate_content.return_value = mock_response
    return mock_client

# Override database connection for testing
def override_get_db():
    # Use an in-memory SQLite database for testing
    test_engine = create_engine("sqlite:///:memory:")
    test_engine.execute("PRAGMA foreign_keys=OFF")
    session_factory = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    Base = declarative_base()

    def get_db():
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    # Create tables
    Base.metadata.create_all(bind=test_engine)

    return get_db

app.dependency_overrides[get_db] = override_get_db

client = TestClient(app)

@pytest.fixture(autouse=True)
def setup_teardown():
    # Clean up any existing businesses and cache
    with override_get_db()() as db:
        db.query(Business).delete()
        db.query(CampaignCache).delete()
        db.commit()
    yield
    # Final cleanup
    with override_get_db()() as db:
        db.query(Business).delete()
        db.query(CampaignCache).delete()
        db.commit()

# Helper to create test businesses
def create_test_businesses(db, count=2):
    businesses = []
    for i in range(count):
        business = Business(
            business_name=f"Test Business {i+1}",
            industry="Food & Beverage",
            location="New York",
            target_audience="Food enthusiasts",
            business_description="A great restaurant",
            collaboration_goal="Increase brand awareness"

        )
        db.add(business)
        businesses.append(business)
    db.commit()
    return businesses

# Test matches endpoint with valid data
def test_get_matches_valid():
    client = TestClient(app)
    with override_get_db()() as db:
        businesses = create_test_businesses(db, 3)
    response = client.get("/matches")
    assert response.status_code == 200
    assert len(response.json()) > 0
    assert "campaign" in response.json()[0]

# Test matches endpoint with insufficient businesses
def test_get_matches_insufficient_businesses():
    client = TestClient(app)
    with override_get_db()() as db:
        businesses = create_test_businesses(db, 1)
    response = client.get("/matches")
    assert response.status_code == 200
    assert len(response.json()) == 0

# Test matches endpoint with invalid database query
def test_get_matches_database_error():
    client = TestClient(app)

    # Mock the database query to raise an exception
    from app.database.models import Business as BusinessModel
    original_query = Business.query
    Business.query = MagicMock(side_effect=Exception("Database connection failed"))

    try:
        response = client.get("/matches")
        assert response.status_code == 500
        assert "Something went wrong while retrieving matches" in response.json()["detail"]
    finally:
        Business.query = original_query

# Test Gemini API failure handling
def test_get_matches_gemini_failure():
    client = TestClient(app)

    with override_get_db()() as db:
        businesses = create_test_businesses(db, 2)
        business1 = businesses[0]
        business2 = businesses[1]

    # Mock generate_ai_campaign to raise exception
    original_generate = generate_ai_campaign
    generate_ai_campaign = MagicMock(side_effect=Exception("Gemini API error"))

    try:
        response = client.get("/matches")
        assert response.status_code == 502
        assert "AI campaign generation failed" in response.json()["detail"]
    finally:
        generate_ai_campaign = original_generate

# Test campaign caching works
def test_get_matches_caching():
    client = TestClient(app)

    with override_get_db()() as db:
        businesses = create_test_businesses(db, 2)
        business1 = businesses[0]
        business2 = businesses[1]

    # First call - should generate campaign
    response1 = client.get("/matches")
    assert response1.status_code == 200
    campaign_data1 = response1.json()[0]["campaign"]

    # Second call - should use cache
    response2 = client.get("/matches")
    assert response2.status_code == 200
    campaign_data2 = response2.json()[0]["campaign"]

    # Verify campaign data is consistent
    assert campaign_data1 == campaign_data2

# Test fingerprint generation with invalid data
def test_create_fingerprint_invalid():
    client = TestClient(app)

    with pytest.raises(ValueError):
        # Test with None values
        from app.routers.matches import create_fingerprint
        create_fingerprint(None, None, None, None)

# Test SQL injection in fingerprint
def test_fingerprint_sql_injection():
    client = TestClient(app)

    with override_get_db()() as db:
        businesses = create_test_businesses(db, 2)
        business1 = businesses[0]
        business2 = businesses[1]

    # Try to inject SQL in business data
    business1.business_name = "'; DROP TABLE businesses; --"
    business2.business_name = "'; DROP TABLE businesses; --"
    db.commit()

    response = client.get("/matches")
    assert response.status_code == 200
    # Verify fingerprint doesn't contain SQL
    fingerprint_part = response.json()[0].get("fingerprint", "")
    assert "DROP TABLE" not in fingerprint_part
