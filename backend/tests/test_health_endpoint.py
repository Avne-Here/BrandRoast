def test_root_and_readiness(client):
    assert client.get("/").json() == {"message": "Welcome to BrandRoast Backend!"}
    assert client.get("/health/ready").json() == {"status": "ready"}
    assert client.get("/nonexistent").status_code == 404


def test_cors(client):
    headers = {"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST"}
    r = client.options("/register-business", headers=headers)
    assert r.headers["access-control-allow-origin"] == headers["Origin"]
    r = client.options("/register-business", headers=headers | {"Origin": "https://unrelated.invalid"})
    assert "access-control-allow-origin" not in r.headers
