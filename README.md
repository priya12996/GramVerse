# GramVerse — AI-Powered Digital Twin for Rural Development

**Live demo:** 🟢 [gram-verse-iota.vercel.app](https://gram-verse-iota.vercel.app) _(frontend in demo mode; backend deploy pending — see steps below)_
**Demo login:** open the Login page and click **“Login as demo user”**
(seeded account `demo@example.com`), or register — in demo mode the OTP is
shown on screen because no SMTP server is configured.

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
                                              │  SMTP (optional) for registration OTP;   │
                                              │  demo mode auto-on when SMTP is absent   │
                                              └──────────────────────────────────────────┘
```

External browser-side APIs: OpenStreetMap tiles + Nominatim reverse geocoding,
Open-Meteo weather (no keys needed).

## Features

- **Auth** — register + email OTP verification (SMTP), login; **demo mode**
  when SMTP is not configured: registration returns a clearly-labelled demo
  OTP and `POST /auth/demo-login` signs in the seeded demo user.
- **Seeded demo village** — on first start with an empty DB, sample village,
  infrastructure, complaints, an outage, community posts/tasks and the demo
  user are created (idempotent; `SEED_DEMO_DATA=false` to disable).
- **Community Hub** (`/community`) — posts + task board stored in the backend
  (`/community/posts`, `/community/tasks` CRUD), with a labelled local/sample
  fallback when the API is unreachable.
- **Village map & infrastructure** — Leaflet map; full CRUD via
  `/infrastructure/`; complaints, outages, crop/water predictions, analytics
  summary.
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
npm run dev                 # http://localhost:5173 (API defaults to 127.0.0.1:8000)
npm run build               # production build
```

## Deploy (Vercel + Render + Neon)

1. **Database (Neon, free):** create a project at neon.tech and copy the
   Postgres connection string. (`postgres://` URLs are normalised automatically.)
2. **Backend (Render):** New → Blueprint, pick this repo, set blueprint path
   `backend/render.yaml` (or create a Web Service manually: Root Directory
   `backend`, build `pip install -r requirements.txt`, start
   `uvicorn app.main:app --host 0.0.0.0 --port $PORT`). Set env vars:
   `DATABASE_URL` (Neon), `SECRET_KEY` (generated), `DEMO_MODE=true` for the
   recruiter demo, optionally `SMTP_EMAIL`/`SMTP_APP_PASSWORD` for real OTP
   (then set `DEMO_MODE=false`), `CORS_ORIGINS` if you add a custom domain
   (`*.vercel.app` is already allowed). Note: Render free tier sleeps when
   idle, so the first request can take ~30–60s.
3. **Frontend (Vercel):** Import this repo, set **Root Directory = `frontend`**,
   framework Vite, and env var `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`.
   `frontend/vercel.json` provides the SPA rewrite. Redeploy after setting the
   env var, then replace the live-demo placeholder at the top of this README.

## Environment variables

| Where | Variable | Purpose |
|---|---|---|
| Frontend | `VITE_API_BASE_URL` | Backend base URL (default `http://127.0.0.1:8000`) |
| Backend | `DATABASE_URL` | Postgres URL; unset = local SQLite |
| Backend | `CORS_ORIGINS` | Extra comma-separated origins (localhost + `*.vercel.app` built in) |
| Backend | `SMTP_EMAIL`, `SMTP_APP_PASSWORD`, `SMTP_HOST`, `SMTP_PORT` | OTP email; unset = demo mode |
| Backend | `DEMO_MODE` | `true`/`false`; unset = on only when SMTP is absent |
| Backend | `SEED_DEMO_DATA` | Seed sample village when DB empty (default `true`) |
| Backend | `SECRET_KEY` | App secret (set a long random value in production) |

See `backend/.env.example` and `frontend/.env.example`. Never commit real secrets.

## Honest limitations

- Crop/water “prediction” and complaint triage are rule-based heuristics, not
  trained ML models.
- Auth is a simple user record in `localStorage` (no JWT/session tokens or
  role-based authorization yet) — fine for a demo, harden before real use.
- Seeded records and sample announcements are demo data, clearly labelled.
