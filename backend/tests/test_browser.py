"""Production bundle + real FastAPI + disposable PostgreSQL + scripted HTTP provider."""
import json
import os
import subprocess
import sys
import time
from pathlib import Path

import httpx
from playwright.sync_api import expect, sync_playwright

from conftest import PROFILES, free_port


def wait_for(url, process):
    with httpx.Client(trust_env=False, timeout=1) as client:
        for _ in range(160):
            if process.poll() is not None:
                raise RuntimeError("Test server exited during startup.")
            try:
                if client.get(url).status_code == 200:
                    return
            except httpx.RequestError:
                pass
            time.sleep(.1)
    raise RuntimeError("Test server did not become ready.")


def test_browser_journey(db, provider, tmp_path):
    backend = Path(__file__).resolve().parents[1]
    frontend = backend.parent / "frontend"
    api_port, ui_port = free_port(), free_port()
    api_url = f"http://127.0.0.1:{api_port}"
    ui_url = f"http://127.0.0.1:{ui_port}"
    environment = dict(os.environ, CORS_ORIGINS=ui_url, VITE_API_URL=api_url,
                       VITE_ANALYTICS_ENABLED="true", VITE_WAITLIST_URL="https://jammie.ai/")
    bundle = tmp_path / "dist"
    subprocess.run(["npm", "run", "build", "--", "--outDir", str(bundle)], cwd=frontend, env=environment, check=True)
    def start_backend():
        return subprocess.Popen([sys.executable, "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port",
                                 str(api_port), "--no-access-log"], cwd=backend, env=environment)
    service = start_backend()
    web = subprocess.Popen([sys.executable, "-m", "http.server", str(ui_port), "--bind", "127.0.0.1",
                            "--directory", str(bundle)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        wait_for(api_url + "/health/ready", service)
        wait_for(ui_url, web)
        with sync_playwright() as pw:
            args = json.loads(os.environ.get("BROWSER_TEST_ARGS", "[]"))
            browser = pw.chromium.launch(executable_path=os.getenv("BROWSER_TEST_EXECUTABLE"), args=args)
            context = browser.new_context(viewport={"width": 1200, "height": 850},
                                          permissions=["clipboard-read", "clipboard-write"])
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            context.route("https://fonts.**/*", lambda route: route.abort())
            # Observe the actual navigation without sending a test referral to the live waitlist.
            context.route("https://jammie.ai/**", lambda route: route.fulfill(body="Waitlist navigation target"))
            page.goto(ui_url)
            page.get_by_role("button", name="Finance", exact=True).click()
            expect(page.get_by_text("The Finance deck is empty.")).to_be_visible()
            names = ["Business name", "Industry", "City and country", "Target audience",
                     "What does your business offer?", "What would a collaboration help you achieve?"]
            for profile in PROFILES:
                page.get_by_text("Register your business", exact=True).click()
                page.get_by_role("button", name="Register business", exact=True).click()
                assert not page.locator("form").evaluate("form => form.checkValidity()")
                for label, value in zip(names, profile.values()):
                    page.get_by_label(label, exact=True).fill(value)
                page.get_by_role("button", name="Register business", exact=True).click()
                expect(page.get_by_text(profile["business_name"] + " is registered.")).to_be_visible()
                expect(page.get_by_role("heading", name=profile["business_name"], exact=True)).to_be_visible()
                if profile == PROFILES[0]:
                    page.get_by_role("button", name="Get matches").click()
                    expect(page.get_by_text("A second registered business", exact=False)).to_be_visible()
            # Defer a real request to observe the button before its response arrives.
            pending = []
            page.route("**/matches?**", lambda route: pending.append(route))
            page.get_by_role("button", name="Get matches").click()
            expect(page.get_by_role("button", name="Finding matches…")).to_be_disabled()
            pending[0].continue_()
            page.unroute("**/matches?**")
            expect(page.get_by_text("85/100")).to_be_visible()
            expect(page.get_by_role("heading", name="The Saturday Route")).to_be_visible()
            page.get_by_text("Campaign Reality Check", exact=True).click()
            expect(page.get_by_text("Resources", exact=True)).to_be_visible()
            expect(page.get_by_text("QA Stride Studio gains")).to_be_visible()
            page.get_by_role("button", name="Close campaign").click()
            page.get_by_role("button", name="Open campaign").click()
            expect(page.get_by_role("heading", name="The Saturday Route")).to_be_visible()
            page.set_viewport_size({"width": 375, "height": 812})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.get_by_role("button", name="Share campaign", exact=True).click()
            page.get_by_role("button", name="Create public link").click()
            link = page.get_by_role("textbox", name="Campaign link")
            expect(link).to_be_visible()
            shared_url = link.input_value()
            assert "?campaign=" in shared_url and "&ref=" in shared_url
            page.get_by_role("button", name="Copy link").click()
            expect(page.get_by_text("Link copied.")).to_be_visible()
            assert page.evaluate("navigator.clipboard.readText()") == shared_url
            with page.expect_download() as dl:
                page.get_by_role("button", name="Download PNG").click()
            assert Path(dl.value.path()).read_bytes()[:8] == b"\x89PNG\r\n\x1a\n"
            # Exercise the native-share dispatch on headless browsers that have no system share sheet.
            page.add_init_script("navigator.share = async data => { window.__share = data.url }")
            page.reload()
            page.get_by_role("button", name="Bakery", exact=True).click()
            page.get_by_role("button", name="Get matches").click()
            page.get_by_role("button", name="Share campaign", exact=True).click()
            page.get_by_role("button", name="Create public link").click()
            page.get_by_role("button", name="Share via device").click()
            assert page.evaluate("window.__share") == shared_url
            page.goto(shared_url)
            expect(page.get_by_role("heading", name="The Saturday Route")).to_be_visible()
            expect(page.get_by_text("QA Crumb Bakery gains")).to_be_visible()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            with page.expect_popup() as popup:
                page.get_by_role("link", name="Visit the Jammie waitlist").click()
            popup.value.wait_for_load_state()
            assert popup.value.url.startswith("https://jammie.ai/?utm_source=collab_chaos") and "ref=" in popup.value.url
            popup.value.close()
            page.get_by_role("link", name="Find your own collaboration").click()
            page.get_by_role("button", name="Fitness", exact=True).click()
            expect(page.get_by_role("heading", name="QA Stride Studio", exact=True)).to_be_visible()
            # Force an actual provider HTTP error after invalidating its old cache.
            from app.database.models import Business, EngagementCount
            from sqlalchemy import select
            record = db.get(Business, 1)
            record.business_description += " Weekend rye is available."
            db.commit()
            provider["status"] = 503
            page.get_by_role("button", name="Get matches").click()
            expect(page.get_by_text("AI campaign unavailable", exact=True)).to_be_visible()
            expect(page.get_by_text("85/100")).to_be_visible()
            provider["status"] = 200
            page.get_by_role("button", name="Retry campaign").click()
            expect(page.get_by_role("heading", name="The Saturday Route")).to_be_visible()
            service.terminate(); service.wait(timeout=10)
            page.reload()
            expect(page.get_by_text("Couldn’t reach BrandRoast.", exact=False)).to_be_visible()
            service = start_backend()
            wait_for(api_url + "/health/ready", service)
            page.get_by_role("button", name="Retry directory").click()
            page.get_by_role("button", name="Fitness", exact=True).click()
            expect(page.get_by_role("heading", name="QA Stride Studio", exact=True)).to_be_visible()
            page.goto(shared_url)
            expect(page.get_by_role("heading", name="The Saturday Route")).to_be_visible()
            events = set(db.scalars(select(EngagementCount.event)))
            assert {"business_registered", "campaign_shared", "referral_opened", "waitlist_clicked",
                    "campaign_opened", "matches_displayed", "page_viewed", "registration_started"} <= events
            # A deck with several real businesses cycles without repeating a card early.
            page.get_by_role("link", name="Find your own collaboration").click()
            page.get_by_text("Register your business", exact=True).click()
            another = PROFILES[0] | {"business_name": "QA Rye Bakery"}
            for label, value in zip(names, another.values()):
                page.get_by_label(label, exact=True).fill(value)
            page.get_by_role("button", name="Register business", exact=True).click()
            expect(page.get_by_role("heading", name="QA Rye Bakery", exact=True)).to_be_visible()
            page.get_by_role("button", name="Draw another card").click()
            expect(page.get_by_role("heading", name="QA Crumb Bakery", exact=True)).to_be_visible()
            page.get_by_role("button", name="Fashion", exact=True).click()
            expect(page.get_by_text("The Fashion deck is empty.")).to_be_visible()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            with httpx.Client(base_url=api_url, trust_env=False) as api_client:
                extra = PROFILES[0] | {"business_name": "QA Third Bakery"}
                assert api_client.post("/register-business", json=extra).is_success
                ranked = api_client.get("/matches?business_id=2&include_campaign=false").json()
                assert len(ranked) >= 3
            page.reload()
            page.get_by_role("button", name="Fitness", exact=True).click()
            page.get_by_role("button", name="Get matches").click()
            invites = page.get_by_role("button", name="Collaborate", exact=True)
            expect(invites).to_have_count(2)
            for i, match in enumerate(ranked[:2]):
                expect(page.locator(".match-head h3").nth(i)).to_have_text(
                    match["business1"] + " × " + match["business2"])
            invitation_urls = []
            for i in range(2):
                opportunity = page.locator("article.match").nth(i)
                opportunity.get_by_role("button", name="Collaborate", exact=True).click()
                link_field = opportunity.get_by_label("Invitation link")
                expect(link_field).to_be_visible()
                invitation_urls.append(link_field.input_value())
            assert invitation_urls[0] != invitation_urls[1]
            recipient = browser.new_context(permissions=["clipboard-read", "clipboard-write"])
            friend = recipient.new_page()
            friend.goto(invitation_urls[1])
            expect(friend.get_by_role("heading", name="Collaboration invitation")).to_be_visible()
            friend.get_by_role("button", name="Copy invitation").click()
            expect(friend.get_by_text("Invitation link copied.")).to_be_visible()
            assert friend.evaluate("navigator.clipboard.readText()") == invitation_urls[1]
            recipient.close()
            assert not errors, errors
            browser.close()
    finally:
        for proc in (service, web):
            if proc.poll() is None:
                proc.terminate()
            proc.wait(timeout=10)
