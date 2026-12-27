# Krikbuzz Live v2

A complete cricket platform: live match centre with ball-by-ball commentary, predictions with a
leaderboard, moderated fan chat, grounded **Ask the Match**, fantasy XI builder, news, series,
teams, players, rankings, videos and an admin dashboard — original Krikbuzz Live branding,
information architecture inspired by modern cricket sites.

- **GitHub:** https://github.com/Ansh-vibe/krikbuzz-live-v2
- **Demo logins:** `fan@krikbuzz.live` / `Fan@12345` (fan) · `admin@krikbuzz.live` / `Admin@12345`
  (admin) — **change these in production** via `FAN_PASSWORD` / `ADMIN_PASSWORD`.
- **Tagline:** Every ball. Every run. Every moment.

> **Honest data labelling.** The live match (id `demo`, Kanpur Kings vs Lucknow Lions) is
> **simulated**. Every static dataset (news, rankings, players, series, videos, points table)
> is fictional **demo data** and is labelled as such in the UI. Nothing here is presented as
> real scores or real people. A licensed-provider adapter (`src/cricketApi.ts`, env
> `CRICKET_API_KEY`) is the single integration point for real data — until a key is wired,
> the app stays in clearly-labelled demo mode.

## The deterministic demo engine (why serverless works)

One demo ball every **2.5 seconds** from a fixed epoch (27 Dec 2026 00:00 UTC). Ball `seq` is a
pure function of wall-clock time; each outcome comes from a PRNG seeded by `seq`. Therefore:

- **Every instance agrees** — laptop, persistent server, or any Vercel serverless function
  computes the identical score, balls and commentary for a given moment. No shared memory,
  no database writes for balls, no simulator interval needed.
- **Replay is gap-free** — `GET /api/matches/demo/balls?since=<seq>` is a deterministic slice;
  WebSocket reconnect replays the same slice before live balls.
- **Settlement needs no writer** — prediction points are derived from the deterministic ball
  sequence on read.
- Cold materialisation fast-forwards state-only for old balls (measured: ~40 ms today,
  ~270 ms simulated 35 days after epoch).

## Dual-mode deployment

| | Vercel (serverless) | Persistent / self-host |
|---|---|---|
| Entry | `api/index.ts` exports the Express app | `src/server.ts` listens + WebSocket hub |
| Live transport | Polling `balls?since=` every ~2 s, labelled **Live (polling)** | WebSocket `/ws` with reconnect replay, labelled **Live (WebSocket)**; polling fallback |
| Simulator | Deterministic from wall-clock (no interval) | Same engine + ticker broadcasting each new ball |
| Admin simulate | Honest `501` (instances would disagree) | `201`, reveals next ball immediately |
| Storage | Prisma/Postgres if `DATABASE_URL` set, else in-memory (resets on cold start) | Same |

The frontend auto-detects: it tries WebSocket first, falls back to polling with backoff, and
the header always labels the transport actually in use.

### Deploy on Vercel

1. Import `Ansh-vibe/krikbuzz-live-v2` in Vercel. `vercel.json` already sets:
   - **Install command:** `npm install --include=dev`
   - **Build command:** `npm run build:vercel` (prisma generate + Vite client build)
   - **Output directory:** `dist-client`
   - **Rewrites:** `/api/*` → `/api/index` (serverless function), everything else → SPA `index.html`
   - **Framework preset:** Other / null (do not pick Vite preset; settings above are explicit)
2. Set environment variables (Project → Settings → Environment Variables):
   - `JWT_SECRET` — **required in production**, long random string.
   - `DATABASE_URL` — strongly recommended (Neon/Supabase Postgres). Without it, users,
     predictions and chat live in per-instance memory and reset on cold starts.
     With it, run `npx prisma migrate deploy` once against that database.
   - `ADMIN_PASSWORD`, `FAN_PASSWORD` — change the demo defaults.
   - Optional: `GROQ_API_KEY` / `GEMINI_API_KEY` (AI commentary upgrade; template fallback
     works with no keys), `CRICKET_API_KEY` (licensed data adapter).
3. Deploy. Verify `https://<your-app>.vercel.app/api/health` returns
   `{"status":"ok", ... "transport":"polling (serverless)"}` and the header shows
   **Live (polling)** with the score advancing every ~2.5 s.

### Run locally / self-host (true WebSockets)

```bash
npm ci
cp .env.example .env        # optional; defaults run in in-memory demo mode
npm run build               # tsc server + vite client
npm start                   # http://localhost:3000
```

Dev with hot reload: `npm run dev` (API :3000) + `npm run dev:client` (Vite :5173, proxies
`/api` and `/ws`). Docker: `docker build -t krikbuzz-v2 . && docker run -p 3000:3000 krikbuzz-v2`.

With Postgres: set `DATABASE_URL`, then `npm run db:generate && npm run db:deploy && npm run db:seed`.

## Pages

| Route | Page |
|---|---|
| `/` | Home — hero, live ticker, personalised favourites, news, points preview, series, teams/players, videos |
| `/live` | Live Scores — live demo card + filters (live/upcoming/completed) |
| `/match/demo` | Match Centre — sticky score header, tabs: Summary (Manhattan, worm, wagon wheel, win probability), Commentary, Scorecard (batting/bowling/FoW/partnerships), Squads, Match Facts |
| `/schedule` `/results` | Fixtures with tournament/team/day filters, reminders · completed demo results |
| `/news` `/news/:slug` | Newsroom (category filter + search) · article with related stories + share |
| `/series` `/series/:id` | Series list · overview/schedule/points+NRR/top performers tabs |
| `/teams` `/team/:id` | Team directory · profile with squad, fixtures, results, favourite |
| `/players` `/player/:id` | Player directory (search/role/team filters) · profile with format stats |
| `/rankings` | Test/ODI/T20I × batting/bowling/all-rounder/teams (demo ratings) |
| `/videos` | Demo video cards — labelled, no fake playback |
| `/points` | Points table with NRR + explainer |
| `/search?q=` | Global search results (live match, teams, players, news) |
| `/fantasy` | Fantasy XI builder — 100 credits, role limits, captain/vice-captain, points calculator. **Informational only, no gambling** |
| `/predictions` | Predict-the-over + my predictions + leaderboard |
| `/fanzone` | Moderated realtime chat + polls (% bars) + reactions |
| `/ask` | Ask the Match — grounded answers, honest refusals, voice input where supported |
| `/login` | Login/signup (demo accounts prefillable) |
| `/admin` | Protected admin dashboard — real `/api/health` telemetry, storage/data mode, simulate controls, local demo content drafts |
| `/about` | How it works, stack, honest limitations, FAQ |

Plus: dark/light toggle (persisted, light default), search autocomplete, notifications
dropdown (local reminders/preferences — no push backend, labelled), favourites
(teams/players/matches in localStorage), mobile drawer + bottom nav, offline banner,
loading skeletons, empty/error states with retry, toasts, back-to-top, PWA
(manifest + service-worker offline shell), SEO/OG meta, `robots.txt`, `sitemap.xml`.

## Mandatory contract

| Endpoint | Behaviour |
|---|---|
| `GET /api/health` | `{status:"ok", storage, dataMode, wsClients, transport}` |
| `POST /api/auth/signup` · `/login` | `{token, user}`; bcrypt-hashed passwords; roles `fan`/`admin`; duplicate 409 |
| `GET /api/matches` · `/api/matches/:id` | Demo match snapshot (scoreboard + recent balls) |
| `GET /api/matches/:id/balls?since=<seq>` | Deterministic balls after `seq`, ascending (replay primitive) |
| `WS /ws?matchId=demo&since=<seq>` | Persistent mode: snapshot, replay missed balls in order, then live `ball`/`commentary`/`chat`/`leaderboard` events |
| `POST /api/matches/:id/predictions` | Auth; buckets `0-5`/`6-10`/`11+`; only the next over is open (else 409 locked); one per fan per over (409 duplicate); scoring 10/3/0 derived on read |
| `GET /api/matches/:id/leaderboard` | Ranked points from settled predictions |
| `POST /api/matches/:id/chat` | Auth; rate limit 5/10 s → 429; moderation → **422** before storage/broadcast |
| `POST /api/matches/:id/ask` | Grounded in computed match facts only; honest refusal otherwise |
| `POST /api/matches/:id/simulate` | Admin only (fan → 403); persistent mode 201, Vercel mode honest 501 |

Per-ball commentary: deterministic template always; in persistent mode an optional LLM line
(Groq → Gemini) may replace it asynchronously after a numbers-grounding check — it never
blocks the feed and never invents stats. On Vercel, commentary is template-first.

## Stack

React 19 + TypeScript + Vite + Tailwind CSS 4 + Framer Motion + React Router + Lucide icons ·
Node + Express 5 + TypeScript + `ws` · Prisma 6 + PostgreSQL (optional) · Zod validation ·
JWT + bcryptjs · Vitest + Supertest. Route-level code splitting; single service serves the
built frontend same-origin in persistent mode.

## Environment variables

See `.env.example`. Key ones: `DATABASE_URL` (optional), `PORT`, `JWT_SECRET`,
`ADMIN_EMAIL`/`ADMIN_PASSWORD`, `FAN_EMAIL`/`FAN_PASSWORD`, `GROQ_API_KEY`/`GROQ_MODEL`,
`GEMINI_API_KEY`/`GEMINI_MODEL`, `CRICKET_API_KEY`/`CRICKET_API_BASE_URL`,
`SIMULATOR_ENABLED`, `CORS_ORIGINS`. Never commit real secrets.

## Tests & verification

```bash
npm run typecheck   # server + client
npm test            # 34 tests: unit (engine determinism, scoring, moderation, ask) +
                    # contract (health/auth/predictions/chat 422+429/ask/simulate 403/201/
                    # WS replay/serverless entry incl. simulate 501)
npm run build
BASE_URL=http://localhost:3000 npm run smoke   # against a running server
```

Measured 27 Dec 2026 locally: typecheck clean, **34/34 tests pass**, production build passes,
smoke **7/7** against the built server in in-memory mode (health, snapshot, balls advancing
seq 17288→17289, `balls?since`, fan login, grounded ask, SPA served). PostgreSQL mode is
implemented via Prisma with a checked-in migration but was **not** exercised against a live
database in this environment (Prisma engine download was blocked here) — verify with
`db:deploy` + smoke after setting `DATABASE_URL`.

## Limitations (honest)

- Simulated demo match + labelled demo datasets; no real cricket data without a licensed key.
- Without `DATABASE_URL`: in-memory storage resets on restart/cold start and is per-instance
  on Vercel (chat/predictions may differ between instances until Postgres is attached).
- No push-notification backend; reminders/preferences are browser-local.
- Wagon-wheel directions are illustrative (demo feed has no shot data) and labelled.
- Win probability is a transparent model estimate, not a guarantee.
- Fantasy is informational only — no gambling or paid contests.
