import pytest
from fastapi.testclient import TestClient

from main import app

client = TestClient(app)

# Test health check endpoint
def test_health_check():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["message"] == "Welcome to BrandRoast Backend!"

# Test invalid path returns 404
def test_invalid_path():
    response = client.get("/nonexistent")
    assert response.status_code == 404

# Test CORS headers (basic check)
def test_cors_headers():
    response = client.get("/")
    assert "access-control-allow-origin" in response.headers
    assert "access-control-allow-methods" in response.headers