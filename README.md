# GramVerse — AI-Powered Digital Twin for Rural Development

**Live app:** 🟢 [gram-verse-iota.vercel.app](https://gram-verse-iota.vercel.app)
· **Backend API:** [gramverse-api.onrender.com/health](https://gramverse-api.onrender.com/health)
_(free-tier hosting — the first request after idle may take ~1 minute to wake
the backend; the app pings it on open, auto-retries reads and shows a clear
"server is waking up" message on submits)_
**Try it:** register with your email — a real OTP is delivered to your inbox
(via Brevo) — or use the clearly-labelled recruiter demo login on the Login page.

GramVerse is a village-services platform built for real users, with a classy
English dashboard (deep green + ivory + gold, Fraunces/Plus Jakarta typography,
glass header, Hindi toggle for navigation/hero). The homepage Digital Twin
cards are fully working: Village, Water and Agriculture rows show live data
(registered villages, active water reports, Bijnor temperature + crop checks)
and open the Map, Power & Water board and Crop Health pages. Inside: complaints
with photo, location, support and discussion threads, a real notice board,
weather alerts, government schemes, helplines, a crop calendar, a village
marketplace, outage reporting, Lost & Found, a blood-donor directory, an
interactive map of real places, crop-health and water prediction (rule-based),
analytics and a Community Hub — backed by the API and a Postgres database,
plus in-browser ML: a Random Forest crop recommender and a TF-IDF+MLP
complaint category suggester (see Machine learning).

## Architecture

```
┌────────────────────────────┐        HTTPS / JSON        ┌──────────────────────────────┐
│  Frontend (Vercel)         │  ───────────────────────▶  │  Backend (Render)            │
│  React 19 + Vite + Router  │   VITE_API_BASE_URL        │  FastAPI + SQLAlchemy        │
│  Leaflet map, Hindi toggle │                            │  15 routers: auth, villages, │
│  20+ pages                 │  ◀───────────────────────  │  complaints, infrastructure, │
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
- **Village map & infrastructure** — Leaflet map centred on Bijnor with 56
  real OpenStreetMap places (hospitals, schools, government offices, roads,
  water bodies) and 7 registered Bijnor-district villages with verified
  coordinates; full CRUD via `/infrastructure/`; analytics summary with real
  database numbers.
- **Complaints, end to end** — file with a photo (compressed in the browser),
  optional GPS location shown as a map marker, rule-based triage, status
  tracking (pending → in progress → resolved/rejected with a panchayat note),
  a support button ("I face this problem too", one per user, toggle) and a
  discussion thread per complaint where official replies are flagged.
- **Notice board** — panchayat/admin publish real notices, scheme info, events
  and alerts via `/announcements/`; labelled sample notices appear only when
  the backend is unreachable.
- **Weather alerts + government schemes** — `/village-info/weather-alerts`
  turns the real Open-Meteo forecast for Bijnor into plain-English alerts
  (heavy rain, heat, frost, storms); `/village-info/schemes` lists PM-KISAN,
  Ayushman Bharat, PM Awas, Ujjwala, Fasal Bima, Jan Dhan, e-Shram and more
  with official links. `/village-info/mandi` serves Agmarknet mandi prices
  once `DATA_GOV_IN_API_KEY` is set — until then it returns a clear
  not-configured status, never fake prices.
- **Important Numbers + Crop Calendar** (`/directory`) — one-tap helplines
  (112, 108, 181, 1098, 1930, 1912, Kisan Call Centre, PM-KISAN, …), local
  numbers added by panchayat/admin, and month-by-month sowing/harvesting
  guidance for UP (Rabi/Kharif/Zaid) with an honest "confirm with KVK" note.
- **Village Marketplace** (`/marketplace`) — buy/sell posts for crops,
  livestock, tools and seeds with category filters, price/unit/quantity and a
  call button; only the poster can mark sold or delete.
- **Power & Water Outage Board** (`/outage`) — report electricity/water
  outages, area-wise counts, older reports separated; only the reporter or
  panchayat/admin can resolve.
- **Lost & Found** (`/lost-found`) — posts for lost/found livestock,
  documents and phones; only the poster can close or delete.
- **Blood Donor Directory** (`/blood-donors`) — opt-in registration (consent
  required, enforced by the backend), blood-group filter, call button,
  opt-out anytime.
- **Working Digital Twin cards** — the homepage Village/Water/Agriculture
  rows are clickable and show live backend/weather data, with honest
  fallback labels while the backend wakes.
- **Profile edit + password reset** — `GET/PATCH /auth/me` for name, mobile
  and village; password reset via email OTP with an enumeration-safe response.
- **Hindi toggle** — header button switches main navigation + hero between
  English and हिंदी (dictionary in `frontend/src/utils/i18n.js`).
- **Panchayat Admin Panel** (`/admin`) — role-checked (panchayat/admin/
  official only): publish/edit/delete notices, update complaint status
  with a note for the citizen, add/edit/delete local numbers, and clean
  test/E2E complaints. Citizens get 403 from every admin API route.
- **Complaint markers with photo** — complaints filed with a real location
  appear on the village map (`GET /complaints/map-markers`); tapping a
  marker shows the photo, status, description and support count.
- **Accessibility mode** — header **A+** large-text toggle (remembered)
  and **🔊 Listen** button that reads the page aloud in Hindi
  (`hi-IN` browser voice) for elderly villagers.
- **Real dashboard data** — risk/health indicators are computed from live
  complaints and outage reports; test/E2E and seeded sample complaints are
  removed automatically and are no longer seeded.
- **Mobile (SMS) OTP plug-in** — `GET /auth/sms-otp/status`,
  `POST /auth/sms-otp/request|verify` (phone verification from Profile).
  Not live until a paid provider (MSG91/Twilio/Fast2SMS) is configured;
  until then the API and UI say so clearly and email OTP remains the route.
- **Mandi prices setup** — set the free `DATA_GOV_IN_API_KEY` in Render
  (see `backend/.env.example`); the mandi section shows the setup steps
  until then, never fake prices.

## Machine learning (in-browser)

Both models run entirely in the browser from exported JSON weights
(`frontend/src/ml/`), lazily loaded only on the page that uses them — no
backend call, so they work even while the free-tier backend wakes.
Reproduce with `python ml/train_models.py` (numpy + scikit-learn); metrics in
`ml/metrics.json`; JS-vs-Python inference check:
`node frontend/src/ml/ml.test.mjs`.

### Crop recommendation — Random Forest
- **Where:** Crop Health page (primary section; the older soil/season
  backend advisory remains below it).
- **Algorithm:** `RandomForestClassifier(n_estimators=40, max_depth=9,
  min_samples_leaf=2, random_state=42)`, exported tree-by-tree to
  `cropModel.json` (244 KB, ~60 KB gzip) with plain-JS traversal.
- **Data:** `ml/crops.csv` — 2,200 labelled records, 22 crops x 100,
  features temperature (°C), humidity (%), rainfall (mm) only (no soil
  N/P/K or pH in this dataset). Copied unchanged from Priya's
  crop-recommendation project dataset. Temperature/humidity prefill from
  live Open-Meteo weather for Bijnor; rainfall is the user's season total.
- **Evaluation:** stratified 80/20 hold-out (1,760 train / 440 test, seed
  42): **Random Forest 93.6% accuracy, 99.8% top-3**; MLP(64) 90.2%;
  Logistic Regression 80.0%. Shipped forest is retrained on all 2,200 rows
  with the evaluated configuration. UI shows top-3 crops + vote-share
  confidence (not a calibrated probability). Clean textbook-style data,
  not field data — confirm with soil testing.

### Complaint category suggester — TF-IDF + MLP
- **Where:** complaint form; as the user types title+description a
  debounced chip suggests e.g. "Suggested: Water (92%) — tap to use".
  It never auto-submits or overrides the user's own category choice.
- **Algorithm:** TF-IDF (unigrams+bigrams, 1,321 terms) + MLP(32 hidden,
  ReLU), exported to `complaintModel.json` (350 KB, ~98 KB gzip) with
  plain-JS inference; tokenizer matches training exactly (lowercase,
  2+ char tokens incl. Devanagari, so Hinglish/Hindi text works).
- **Data — constructed, honestly:** 300 labelled examples (60 per exact
  GramVerse category: road/water/electricity/sanitation/other) written as
  English + Hinglish + a little Hindi-script phrases from the category
  definitions (`ml/complaint_examples.json`). This is **not** real
  complaint data, so accuracy is only meaningful on that constructed set.
- **Evaluation:** stratified 80/20 hold-out (240/60, seed 42):
  **TF-IDF + MLP 93.3%** vs TF-IDF + Logistic Regression (C=10) 91.7%;
  the MLP shipped, retrained on all 300 examples. Real-world accuracy
  will be lower; retrain on real complaints as they accumulate.

### Leaf disease — linked CNN (external)
Crop Health links to the separate live Disease Detection app
([disease-detection-ml-model.vercel.app](https://disease-detection-ml-model.vercel.app)),
a CNN leaf-photo classifier maintained in its own repo. Its model files
are not copied into GramVerse.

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
| Backend | `DATA_GOV_IN_API_KEY` | Enables real Agmarknet mandi prices; unset = clear not-configured status |

See `backend/.env.example` and `frontend/.env.example`. Never commit real secrets.

## Honest limitations

- Water prediction and backend complaint triage are rule-based heuristics.
  Crop recommendation and the complaint category suggester are trained ML
  models running in the browser (see Machine learning above) with the
  dataset limits stated there.
- Write/delete routes enforce the JWT: creating posts/complaints needs login,
  and edit/delete/status actions are restricted to the owner or
  panchayat/admin roles (unauthenticated delete returns 401, verified live).
  Panchayat/admin roles are granted by the owner directly in the database —
  users cannot self-assign them.
- Mobile SMS OTP is not live yet (needs a paid provider); the SMS plug-in
  code is ready and email OTP is the live route.
- Rate limiting is in-memory (resets on restart, single instance only).
- Seeded records and sample announcements are demo data, clearly labelled.
