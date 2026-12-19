# GramVerse — AI-Powered Digital Twin for Rural Development

**Live demo:** 🟢 [gram-verse-iota.vercel.app](https://gram-verse-iota.vercel.app) _(frontend in demo mode; backend deploy pending — see steps below)_
**Demo login:** open the Login page and click **“Login as demo user”**
(seeded account `demo@example.com`), or register — in demo mode the OTP is
shown on screen until a real email route (Brevo API) is configured.

GramVerse is a village-services platform: interactive village map,
infrastructure registry, complaints with rule-based AI triage, crop-health and
water-shortage prediction (rule-based), electricity outage tracking, analytics,
and a Community Hub (shared posts + task board) backed by the API.

## Architecture

```
┌────────────────────────────┐        HTTPS / JSON        ┌──────────────────────────────┐
│  Frontend (Vercel)         │  ───────────────────────▶  │  Backend (Render)            │
│  React 19 + Vite + Router  │   VITE_API_BASE_URL        │  FastAPI + SQLAlchemy        │
│  Leaflet map, Hindi toggle │                            │  9 routers: auth, villages,  │
│  14 pages                  │  ◀───────────────────────  │  complaints, infrastructure, │
└────────────────────────────┘     CORS: localhost +      │  crop, water, electricity,   │
                                   *.vercel.app + env     │  analytics, community        │
                                                          └──────────────┬───────────────┘
                                                                         │
                                              ┌──────────────────────────▼───────────────┐
                                              │  Database: Neon/Supabase Postgres        │
                                              │  (DATABASE_URL) — SQLite locally         │
                                              │  Brevo API (optional) for registration OTP;│
                                              │  demo mode auto-on when email is absent  │
                                              └──────────────────────────────────────────┘
```

External browser-side APIs: OpenStreetMap tiles + Nominatim reverse geocoding,
Open-Meteo weather (no keys needed).

## Features

- **Auth** — register + email OTP verification (Brevo HTTP API, SMTP
  fallback), login returns a signed
  **JWT** (HS256, 24h expiry, secret from env); passwords are bcrypt-hashed,
  OTPs stored only as SHA-256 hashes, auth/OTP endpoints are rate-limited per
  IP, and responses carry security headers. **Demo mode** when email is not
  configured: registration returns a clearly-labelled demo OTP and
  `POST /auth/demo-login` signs in the seeded demo user.
- **Seeded demo village** — on first start with an empty DB, sample village,
  infrastructure, complaints, an outage, community posts/tasks and the demo
  user are created (idempotent; `SEED_DEMO_DATA=false` to disable).
- **Community Hub** (`/community`) — posts + task board stored in the backend
  (`/community/posts`, `/community/tasks` CRUD), with a labelled local/sample
  fallback when the API is unreachable.
- **Village map & infrastructure** — Leaflet map; full CRUD via
  `/infrastructure/`; complaints, outages, crop/water predictions, analytics
  summary.
- **Complaint photo + support** — citizens can attach a photo (compressed in
  the browser before upload) and logged-in villagers can support a complaint
  ("main bhi ye problem face karta hoon", one support per user, toggle).
- **Announcements** — panchayat/admin publish real notices, scheme (yojana)
  info, events and alerts via `/announcements/`; the board shows labelled
  sample notices only when the backend is unreachable.
- **Profile edit** — `GET/PATCH /auth/me` for name, mobile number and village.
- **Village info (roz ke kaam)** — `/village-info/weather-alerts` real
  Open-Meteo forecast se barish/garmi/pala/aandhi alert, `/village-info/schemes`
  sarkari yojana list official links ke saath, `/village-info/mandi` Agmarknet
  mandi bhav jab `DATA_GOV_IN_API_KEY` env set ho (bina key ke saaf
  not-configured status, nakli bhav nahi).
- **Hindi toggle** — header button switches main navigation + hero between
  English and हिंदी (dictionary in `frontend/src/utils/i18n.js`).

## Run locally

Backend (Python 3.10+):

```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # optional; demo mode works with no .env at all
uvicorn app.main:app --reload
# health: http://127.0.0.1:8000/health   docs: http://127.0.0.1:8000/docs
```

Frontend (Node 20.19+ / 22.12+):

```bash
cd frontend
npm install
cp .env.example .env.local  # points the UI at http://127.0.0.1:8000
npm run dev                 # http://localhost:5173 (unset = labelled demo mode)
npm run build               # production build
```

## Deploy (Neon + Render + Vercel) — 3-step checklist

Everything code-side is ready (`render.yaml` at the repo root, CORS for
`*.vercel.app`, `VITE_API_BASE_URL` wiring). Only account clicks remain:

**Step 1 — Database on Neon (free, ~2 min)**
1. Go to [neon.tech](https://neon.tech) → **Sign up with GitHub**.
2. **Create project** (name: `gramverse`, region: closest, e.g. Singapore).
3. On the project dashboard, copy the **connection string** (keep
   "Pooled connection" ON — the host contains `-pooler`). It looks like
   `postgresql://user:password@ep-....-pooler....aws.neon.tech/neondb?sslmode=require`.
   Treat it like a password: paste it only into Render in Step 2, never commit it.

**Step 2 — Backend on Render (free, ~3 min)**
1. Go to [render.com](https://render.com) → sign in with GitHub →
   **New + → Blueprint** → select the **GramVerse** repo. Render reads the
   root `render.yaml` automatically (service `gramverse-api`, free plan,
   health check `/health`).
2. When asked for env values, paste the Neon string as **`DATABASE_URL`**
   and click **Apply**. (`JWT_SECRET` is generated for you; `DEMO_MODE=true`
   keeps the recruiter demo login; SMTP vars can stay empty.)
3. Wait for the first deploy, then open
   `https://gramverse-api.onrender.com/health` (should say `"healthy"`) and
   `/ready` (should say `"ready": true` — proves the Neon connection works).
   Note: free tier sleeps when idle, first request takes ~30–60s.

**Step 3 — Point Vercel at the backend (~1 min)**
1. [vercel.com](https://vercel.com) → GramVerse project → **Settings →
   Environment Variables** → add `VITE_API_BASE_URL` =
   `https://gramverse-api.onrender.com` (no trailing slash), Production.
2. **Deployments → ⋯ → Redeploy** (env vars only apply to new builds).
3. Open the site → Login → **Login as demo user**: Community Hub should now
   say "Live from the GramVerse backend" instead of the demo-mode note.

Optional later — real OTP emails: Render's **free tier blocks outbound
SMTP ports (25/465/587)**, so Gmail SMTP cannot work there. Use the
**Brevo HTTP API** instead (HTTPS, free 300 emails/day, one verified
sender address is enough — no domain needed): create a free account at
[brevo.com](https://www.brevo.com) with your sender email, verify that
sender under **Settings → Senders, domains, IPs**, generate a key under
**Settings → SMTP & API → API keys**, then set `BREVO_API_KEY` +
`EMAIL_FROM` (the verified sender) on Render and `DEMO_MODE=false`.
Until email delivery is verified, keep `DEMO_MODE=true` so registration
falls back to the labelled on-screen demo OTP instead of failing.
Add a custom domain to `CORS_ORIGINS` if the frontend moves off
`*.vercel.app`.

### Database & migrations

Tables are created with SQLAlchemy `create_all` on startup and demo data is
seeded idempotently (only when empty). That is fine for a fresh free-tier
Neon DB, but `create_all` never alters existing tables — before storing real
production data, switch to Alembic migrations. Connection pooling is tuned
for Neon's pooled endpoint (small pool, pre-ping, prepared statements off).

### Security notes

- Passwords: bcrypt (passlib). OTPs: SHA-256 hash at rest, constant-time
  compare, 10-minute expiry. Login: JWT HS256, `JWT_EXPIRE_MINUTES` expiry,
  secret from `JWT_SECRET` env (if unset, a random per-process secret is used
  so tokens reset on restart — never a known default).
- Rate limits per IP (in-memory, single-instance): register 5/15min,
  login 10/5min, verify-OTP 10/10min, demo-login 20/5min → `429` +
  `Retry-After`. Multi-instance production would need a shared store (Redis).
- Structured errors `{status, message, detail, errors?}`, security headers
  (CSP `default-src 'none'` on the JSON API, frame denial, nosniff, HSTS on
  HTTPS), CORS restricted to localhost + `*.vercel.app` + `CORS_ORIGINS`.
- `/health` = liveness (no DB), `/ready` = DB ping + config flags.

## Environment variables

| Where | Variable | Purpose |
|---|---|---|
| Frontend | `VITE_API_BASE_URL` | Backend base URL; unset = labelled demo mode |
| Backend | `DATABASE_URL` | Postgres URL; unset = local SQLite |
| Backend | `CORS_ORIGINS` | Extra comma-separated origins (localhost + `*.vercel.app` built in) |
| Backend | `BREVO_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME` | OTP email via Brevo HTTPS API (preferred; works on Render free) |
| Backend | `SMTP_EMAIL`, `SMTP_APP_PASSWORD`, `SMTP_HOST`, `SMTP_PORT` | OTP email SMTP fallback (blocked on Render free); unset = demo mode |
| Backend | `DEMO_MODE` | `true`/`false`; unset = on only when email is absent; `true` = temporary on-screen OTP fallback |
| Backend | `SEED_DEMO_DATA` | Seed sample village when DB empty (default `true`) |
| Backend | `JWT_SECRET` | JWT signing secret (Render generates it; unset = ephemeral per-process) |
| Backend | `JWT_EXPIRE_MINUTES` | Login token lifetime (default `1440` = 24h) |

See `backend/.env.example` and `frontend/.env.example`. Never commit real secrets.

## Honest limitations

- Crop/water “prediction” and complaint triage are rule-based heuristics, not
  trained ML models.
- Login returns a JWT and the frontend sends it as a Bearer token, but API
  routes do not yet enforce authorization/roles per endpoint — anyone can
  still call CRUD routes. Fine for a demo; add route guards before real use.
- Rate limiting is in-memory (resets on restart, single instance only).
- Seeded records and sample announcements are demo data, clearly labelled.
