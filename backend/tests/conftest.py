import importlib.util
import json
import os
import secrets
import shutil
import socket
import subprocess
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pytest


def free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


@pytest.fixture(scope="session")
def postgres(tmp_path_factory):
    # Never read the developer DATABASE_URL or connect to an existing database.
    folder = tmp_path_factory.mktemp("brandroast_pg")
    bindir = Path(shutil.which("initdb")).parent if shutil.which("initdb") else (
        Path(importlib.util.find_spec("pgserver").origin).parent / "pginstall" / "bin")
    port = free_port()
    data = folder / "cluster"
    subprocess.run([bindir / "initdb", "-D", data, "-A", "trust", "-U", "br_test",
                    "--locale=C", "--encoding=UTF8"], check=True, stdout=subprocess.DEVNULL)
    ctl = [bindir / "pg_ctl", "-D", data]
    subprocess.run([*ctl, "-l", folder / "log", "-o",
                    f"-h 127.0.0.1 -p {port} -c unix_socket_directories=''", "-w", "start"], check=True)
    try:
        yield f"postgresql+psycopg://br_test@127.0.0.1:{port}/postgres"
    finally:
        subprocess.run([*ctl, "-m", "fast", "-w", "stop"], check=True)


@pytest.fixture(scope="session")
def app_env(postgres):
    with pytest.MonkeyPatch.context() as patch:
        patch.setenv("DATABASE_URL", postgres)
        patch.setenv("APP_ENV", "test")
        patch.setenv("PYTHON_DOTENV_DISABLED", "1")
        patch.setenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
        patch.setenv("ANALYTICS_ENABLED", "true")
        for key in ("AI_PROVIDER", "FREELLM_API_KEY", "ANTHROPIC_AUTH_TOKEN", "GEMINI_API_KEY", "GROQ_API_KEY"):
            patch.delenv(key, raising=False)
        from app.database.migrate import initialize
        initialize()
        yield


@pytest.fixture
def db(app_env):
    from sqlalchemy import text
    from app.database.connection import SessionLocal
    with SessionLocal.begin() as s:
        s.execute(text("TRUNCATE engagement_counts, shared_campaigns, campaign_cache, businesses RESTART IDENTITY"))
    with SessionLocal() as s:
        yield s


@pytest.fixture
def client(db):
    from fastapi.testclient import TestClient
    from main import app
    with TestClient(app, client=("test-" + secrets.token_hex(4), 50000)) as client:
        yield client


PROFILES = [
    dict(business_name="QA Crumb Bakery", industry="Bakery", location="Pune, India",
         target_audience="Early morning runners and families", business_description="Bakes oat rolls for runners at weekend markets.",
         collaboration_goal="Meet new customers at our bakery"),
    dict(business_name="QA Stride Studio", industry="Fitness", location="Pune, India",
         target_audience="Recreational runners and cyclists", business_description="Coaches small groups of runners for their first race.",
         collaboration_goal="Increase brand awareness for our coaching"),
]
CAMPAIGN = dict(campaign_name="The Saturday Route", campaign_idea="Invite runners to collect a route card at the bakery and a return voucher at the studio.",
                execution_plan=["The bakery signs off on a one-week voucher.", "The studio adds the bakery stop to its printed route card.",
                                "Both partners tally redeemed vouchers after the pilot."],
                business1_benefit="Bakery staff can count first visits from studio runners.",
                business2_benefit="The studio can identify coaching enquiries from bakery visitors.")


@pytest.fixture
def registered(client):
    return [client.post("/register-business", json=p).json() for p in PROFILES]


@pytest.fixture
def provider(monkeypatch):
    # An actual loopback HTTP server with a scripted provider response, only for tests.
    state = {"status": 200, "raw": json.dumps(CAMPAIGN), "calls": [], "delay": 0}
    token = secrets.token_hex(24)

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            import time
            if self.path != "/v1/chat/completions" or self.headers.get("Authorization") != "Bearer " + token:
                self.send_error(401)
                return
            state["calls"].append(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
            time.sleep(state["delay"])
            self.send_response(state["status"])
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"choices": [{"finish_reason": "stop",
                "message": {"content": state["raw"]}}]}).encode())

        def log_message(self, *args):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    monkeypatch.setenv("AI_PROVIDER", "freellm")
    monkeypatch.setenv("FREELLM_API_KEY", token)
    monkeypatch.setenv("FREELLM_BASE_URL", f"http://127.0.0.1:{server.server_port}")
    try:
        yield state
    finally:
        server.shutdown()
        server.server_close()
        thread.join()
