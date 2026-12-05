# BrandRoast × Jammie AI

BrandRoast matches registered businesses using their public profiles. It generates a campaign for a selected pair, explains the evidence behind the match, and lets visitors publish a compact campaign card.

## Run locally

Use PostgreSQL, Python 3.12 and Node 24. The commands below start from the repository root. An existing PostgreSQL database named `brandroast` can be reused. For a fresh local installation, run `createdb brandroast` once with a PostgreSQL role allowed to create databases.

**Backend**

```sh
cd backend
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
cp -n .env.example .env
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Set the database connection and AI provider configuration privately in `backend/.env` or the process environment. Existing exported values take precedence. Development startup creates missing tables. Scores and registrations work when AI is unavailable.

**Frontend, in a second terminal**

```sh
cd frontend
npm ci
npm run dev -- --host 127.0.0.1 --port 5173
```

Open [BrandRoast locally](http://127.0.0.1:5173). The Vite development server forwards `/api` to FastAPI on port 8000. Alternatively, set `VITE_API_URL` to the API origin, including any deployment prefix. Use public values only in `VITE_*` variables.

## Provider configuration

| Provider | Backend configuration |
| --- | --- |
| FreeLLMAPI | Set `AI_PROVIDER=freellm` and supply `FREELLM_API_KEY` or `ANTHROPIC_AUTH_TOKEN`. `FREELLM_BASE_URL` and `FREELLM_MODEL` take precedence over `ANTHROPIC_BASE_URL` and `ANTHROPIC_MODEL`. Development defaults to `http://127.0.0.1:31415` and model `auto`. The adapter appends `/v1` if needed. |
| Groq | Set `AI_PROVIDER=groq`, `GROQ_API_KEY` and optionally `GROQ_MODEL`. |
| Gemini | Set `AI_PROVIDER=gemini`, `GEMINI_API_KEY` and optionally `GEMINI_MODEL`. |
| Automatic selection | `AI_PROVIDER=auto` selects the first configured provider in the order FreeLLMAPI, Groq, Gemini. Retries stay with that provider. |

Business owners submit public profiles. The AI provider receives the two profiles and match evidence. FreeLLMAPI and Groq use chat completions. Gemini uses its native generation API. Campaigns require all five fields and three to five non-empty steps. Generation makes at most two attempts. An invalid campaign or provider failure leaves the score and reasons available.

## Scoring

A score counts profile evidence out of 100. It does not predict campaign success. A pair needs two signals, including at least one from audience, industry or description.

| Signal | Points | Evidence shown to the user |
| --- | ---: | --- |
| Audience | 30 | Shared audience terms after normalization and common-word filtering |
| Industry | 20 or 10 | A curated complementary pair earns 20. The same industry earns 10. |
| Market | 15 | Matching reported location after normalization and broad-market checks |
| Description | 15 | At least two shared substantive terms |
| Objectives | 20 | Shared or compatible goal categories, with both submitted goals quoted |

Profiles with the same normalized name and location use the oldest ID for matching. Exact registration retries return that record. Conflicting registrations receive HTTP 409. Existing rows remain available in the directory. A physical campaign needs consistent city-and-region or city-and-country information. Ambiguous or different markets require a digital pilot. The Reality Check uses the proposed activities to flag resources, obstacles and a simpler pilot. Partners still need to confirm capacity and permissions.

## API and persistence

| Operation | Contract |
| --- | --- |
| `GET /`, `GET /health/ready` | Liveness and database/schema readiness |
| `POST /register-business`, `GET /businesses` | Validated public profile registration and directory |
| `GET /matches` | A ranked JSON array with campaigns by default, five per page. `offset` paginates, and `X-Total-Count` gives the eligible total. |
| `GET /matches?business_id=ID&include_campaign=false` | Score and evidence for one business without an AI request. Supports up to 25 scored results per page. |
| `GET /campaigns/A/B` | A validated, cached campaign and a Reality Check. Either ID order resolves to the same pair. |
| `POST /campaigns/A/B/share` | Takes the reviewed `revision` from `share_revision`. Publishes an immutable snapshot of the displayed public card. |
| `GET /shared/TOKEN` | Only the public names, campaign title, short description and reciprocal benefits. |
| `POST /events` | Allowlisted engagement event and optional campaign referral. Stores daily aggregate counts. |

The cache keeps its existing ordered pair constraint and 64-character fingerprint. The fingerprint includes IDs, profile data, match evidence and a version. PostgreSQL transaction locks serialize competing generations and registration retries. Invalid cached content is regenerated. Snapshot and aggregate-event storage use two additional tables. Run the read-only audit to count legacy duplicates, incomplete profiles, invalid cache entries and orphaned or stale pairs. It prints totals without profile text.

```sh
cd backend
.venv/bin/python -m app.database.audit
```

## Verification

Install the frontend dependencies first. The test suite starts its own disposable PostgreSQL cluster as a regular user, an HTTP provider fixture and a browser. Test data never uses the application's configured database. The test PostgreSQL binaries come from a local `initdb` installation or the test-only `pgserver` wheel on supported platforms.

```sh
cd backend
. .venv/bin/activate
python -m pip install -r requirements-test.txt
python -m playwright install chromium
python -m pytest -q
```

If Chromium is already installed, `BROWSER_TEST_EXECUTABLE` can point to its binary. The browser test exercises the production frontend bundle against a real FastAPI process. Its scripted provider makes API contracts, failure handling and cache behaviour reproducible. Live model quality and credentials require a separate run against the intended service.

```sh
cd frontend
npm ci
npm run lint
npm run build
```

## Deployment

Set `APP_ENV=production`, `DATABASE_URL` and `CORS_ORIGINS` on the backend. Use a comma-separated list of explicit HTTPS frontend origins. Use the hosting platform's secret manager for tokens. Set a reachable HTTPS FreeLLMAPI base URL and model when deploying that adapter. Before starting the service, run the additive schema initialization with a role that can create the two new tables. Existing installations can run the read-only audit first.

```sh
cd backend
.venv/bin/python -m app.database.migrate
.venv/bin/python -m uvicorn main:app --host 0.0.0.0 --port 8000
```

Serve `frontend/dist` after a production build. Set `VITE_API_URL` to the HTTPS backend at build time or configure the same-origin reverse proxy to strip `/api`. The Vite dev proxy is development-only. Point readiness probes at `/health/ready`. The API has per-process rate and concurrency limits. Multiple replicas need a shared edge limit for a global budget, with trusted proxy configuration for client addresses.

The Jammie CTA retains the repository's `https://jammie.ai/` destination and campaign parameters. Override it at build time with `VITE_WAITLIST_URL` when an approved signup destination is available. A click records outbound interest. Signup completion requires a separate confirmed integration. Referral IDs identify public campaigns. Set `ANALYTICS_ENABLED=false` on the backend and `VITE_ANALYTICS_ENABLED=false` when building the frontend to turn analytics off.
