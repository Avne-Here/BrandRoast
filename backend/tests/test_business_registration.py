import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.ext.declarative import declarative_base

from main import app
from app.database.connection import get_db, DATABASE_URL, engine
from app.database.models import Business as BusinessModel
from app.schemas.business import Business

# Use an in-memory SQLite database for testing
SQLALCHEMY_DATABASE_URL = "sqlite:///./test.db"

engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def override_get_db():
    try:
        db = TestingSessionLocal()
        yield db
    finally:
        db.close()

app.dependency_overrides[get_db] = override_get_db

client = TestClient(app)

@pytest.fixture(autouse=True)
def setup_database():
    # Create tables
    Base.metadata.create_all(bind=engine)
    yield
    # Drop tables
    Base.metadata.drop_all(bind=engine)

# Test valid business registration
def test_register_business_valid():
    business_data = {
        "business_name": "Test Restaurant",
        "industry": "Food & Beverage",
        "location": "New York",
        "target_audience": "Food enthusiasts",
        "business_description": "A great restaurant with excellent food",
        "collaboration_goal": "Increase brand awareness"
    }
    response = client.post("/register-business", json=business_data)
    assert response.status_code == 200
    assert response.json()["business_name"] == "Test Restaurant"
    assert response.json()["id"] is not None

# Test invalid business registration - missing required fields
def test_register_business_missing_fields():
    business_data = {
        "business_name": "Test Restaurant",
        "industry": "Food & Beverage",
        "location": "New York",
        "target_audience": "Food enthusiasts",
        "business_description": "A great restaurant"
        # Missing collaboration_goal
    }
    response = client.post("/register-business", json=business_data)
    assert response.status_code == 422
    assert "collaboration_goal" in str(response.text)

# Test invalid business registration - blank values
def test_register_business_blank_values():
    business_data = {
        "business_name": "   ",
        "industry": "   ",
        "location": "   ",
        "target_audience": "   ",
        "business_description": "   ",
        "collaboration_goal": "   "
    }
    response = client.post("/register-business", json=business_data)
    assert response.status_code == 422
    assert "cannot contain only spaces" in str(response.text)

# Test invalid business registration - too short values
def test_register_business_min_length():
    business_data = {
        "business_name": "AB",
        "industry": "AB",
        "location": "AB",
        "target_audience": "AB",
        "business_description": "AB",
        "collaboration_goal": "AB"
    }
    response = client.post("/register-business", json=business_data)
    assert response.status_code == 422
    assert "String should have at least 2 characters" in str(response.text)

# Test invalid business registration - too long values
def test_register_business_max_length():
    business_data = {
        "business_name": "A" * 101,
        "industry": "A" * 101,
        "location": "A" * 151,
        "target_audience": "A" * 201,
        "business_description": "A" * 1001,
        "collaboration_goal": "A" * 501
    }
    response = client.post("/register-business", json=business_data)
    assert response.status_code == 422
    assert "String should have at most 100 characters" in str(response.text)

# Test SQL injection attempt
def test_register_business_sql_injection():
    business_data = {
        "business_name": "Test'; DROP TABLE businesses; --",
        "industry": "Food & Beverage",
        "location": "New York",
        "target_audience": "Food enthusiasts",
        "business_description": "A great restaurant",
        "collaboration_goal": "Increase brand awareness"
    }
    response = client.post("/register-business", json=business_data)
    assert response.status_code == 200
    # Verify the business name was sanitized
    db = TestingSessionLocal()
    business = db.query(BusinessModel).first()
    assert business.business_name == "Test'; DROP TABLE businesses; --"
    # Verify no SQL injection occurred by checking only one business exists
    assert db.query(BusinessModel).count() == 1
    db.close()