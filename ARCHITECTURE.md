# Krikbuzz Live v2 — Architecture

## System shape

One codebase, two runtimes, one deterministic engine:

```
                        ┌────────────────────────────────────────────┐
  Browser (React SPA)   │  Deterministic demo engine (src/engine.ts) │
  ───────────────────   │  seq = f(wall-clock), outcome = PRNG(seq)  │
  WS try ──► /ws        │  scoreboard/predictions derived on read    │
  else poll ─► /api/*   └──────────────┬─────────────────────────────┘
                                       │
              ┌────────────────────────┴────────────────────────┐
              │                                                 │
   Persistent mode (src/server.ts)                 Vercel mode (api/index.ts)
   Express listen + ws hub + ticker                Express app exported, no listen,
   broadcasts each new ball                        no WS, no interval; polling only
              │                                                 │
              └────────────────────────┬────────────────────────┘
                                       │
                        Store interface (src/store.ts)
                        ├─ MemoryStore  (default demo mode)
                        └─ PrismaStore  (DATABASE_URL set → PostgreSQL)
                        users · predictions · chat  (balls are derived, not stored)
```

## Why deterministic time-based balls

Serverless functions cannot hold a simulator interval or a WebSocket server, and multiple
instances must not disagree about the score. So the demo match is a pure function of time:

- `seqAtTime(now) = floor((now − epoch) / 2500) + 1`, epoch = 27 Dec 2026 00:00 UTC.
- Ball outcome = mulberry32 PRNG seeded by `seq` (weighted T20 distribution incl. wides,
  no-balls, byes, wickets). Innings/cycle transitions are a deterministic state machine
  over those outcomes; the T20 loops forever, `seq` never resets.
- Any process materialises state by simulating from seq 1 (fast-forward: state-only steps
  for balls outside a 1200-ball retention window; measured ~40 ms at launch, ~270 ms at
  +35 days). Retained balls cover the current cycle, replay and settlement; older over
  outcomes are recomputed deterministically on demand.
- Consequences: replay = deterministic slice; prediction settlement = derived on read
  (no writer process); Ask facts = computed from the same sequence; commentary template =
  deterministic. Admin `simulate` only exists in persistent mode (manual offset);
  on Vercel it returns an honest 501 instead of forking reality per instance.

Trade-off: the demo timeline is fixed — you cannot pause or rewind the "live" match, and a
licensed real feed would replace the generator with provider ingestion (see adapter below)
while keeping seq/replay semantics by assigning seq at ingest.

## Realtime transports

- **Persistent:** `src/hub.ts` upgrades `/ws?matchId=demo&since=<seq>`, sends a snapshot,
  replays stored/deterministic balls with `seq > since` in order, then streams live
  `ball` (with scoreboard), `commentary`, `chat` and `leaderboard` events. Engine ticker
  polls the clock and broadcasts each new seq exactly once per process.
- **Vercel:** no WS. Client polls `GET /api/matches/demo` (snapshot) every ~2 s with
  exponential backoff on failure; `balls?since=` is the replay primitive.
- **Client** (`client/src/context/AppContext.tsx`) tries WS first (3.5 s open timeout,
  one retry), then falls back to polling permanently for the session. Header labels the
  actual transport: *Live (WebSocket)* vs *Live (polling)* vs *Offline*. Balls merge by
  `seq` (dedupe), cycle changes prune old-cycle balls.

## Predictions

Open target = next over to start (over 1 at innings start; none in over 20). Server rejects
locked/non-open overs and duplicates with 409 (DB unique constraint backs this in Postgres
mode). Settlement is **derived**: `decoratePrediction` checks whether the predicted over is
complete in the deterministic sequence and computes 10 (exact bucket) / 3 (adjacent) / 0.
Leaderboard aggregates decorated predictions — identical on every instance.

## Chat moderation & rate limiting

Write-path gate: lexicon moderation runs before storage/broadcast; abuse → HTTP 422 and is
never persisted. Sliding-window limiter: 5 messages / 10 s / user → 429. Accepted messages
broadcast over WS (persistent) and are fetched by polling clients on an interval.

## AI: commentary + Ask

- Commentary: deterministic template is generated with the ball and always published.
  In persistent mode, if `GROQ_API_KEY`/`GEMINI_API_KEY` are set, an async LLM line
  (Groq → Gemini, 4 s timeouts) may replace it **only if** every number in the line is in
  the allowed fact set (`numbersGrounded`); otherwise it is discarded. Source is labelled
  `llm` vs `template` in the UI. Serverless mode is template-first.
- Ask: facts (score, rates, top scorer/bowler, boundaries, last over) are computed from
  balls; answers are assembled only from those facts. Future/unsupported questions get an
  explicit refusal. No LLM is required for correctness.

## Storage

`Store` interface with two implementations sharing all contract behaviour:

- `MemoryStore` — zero-config demo mode. Resets on restart; per-instance on Vercel.
  `/api/health` reports `storage:"memory"` honestly.
- `PrismaStore` — PostgreSQL via Prisma 6, dynamically imported only when `DATABASE_URL`
  is set (demo mode never needs a generated client). Schema + initial migration in
  `prisma/`. Balls are not stored (derived); users/predictions/chat/match row are.

Auth: bcryptjs password hashing, stateless JWT (7 d), roles enforced server-side
(`adminOnly` middleware). Demo fan/admin seeded idempotently from env-overridable defaults.

## Licensed cricket API adapter (not yet real data)

`src/cricketApi.ts` is the single integration point. Without `CRICKET_API_KEY` the app is in
demo mode and says so (`/api/health` → `dataMode:"demo"`). To go live:

1. Choose a licensed provider; set `CRICKET_API_KEY` + `CRICKET_API_BASE_URL` server-side only.
2. Map provider payloads into the existing `Ball`/`Scoreboard` shapes; assign monotonic
   `seq` at ingest and persist balls (schema already supports it) so replay/predictions/
   Ask keep working unchanged.
3. Caching/rate limits: `ProviderCache` TTL cache (15 s default) in front of provider
   calls; poll provider at its allowed cadence, serve all clients from cache/DB; budget
   quota per endpoint; on provider failure serve last-known state with a stale label —
   never fabricate scores.
4. Replace client demo datasets page-by-page; remove "Demo data" badges only where real
   data actually flows.

No scraping of any cricket site is used or planned.

## Frontend architecture

Modular React + TypeScript: `context/AppContext` (live state, auth, theme, favourites,
reminders, toasts), `components/` (Header with search/notifications/drawer/bottom-nav,
panels: ScoreCard/Prediction/Leaderboard/Chat/Ask, Charts: Manhattan/worm/wagon-wheel/
win-probability, ui primitives), `pages/` (route-level code-split via `React.lazy`),
`data/demo.ts` (labelled fictional dataset), `lib/types.ts` (API client + ball helpers).
Tailwind CSS 4 with CSS-variable theming (light default, persisted dark toggle; deep navy +
cricket green + yellow live highlights, Poppins). Framer Motion page/section transitions.
PWA manifest + service worker (app-shell cache; `/api` never cached; last snapshot in
localStorage for offline viewing).

## Failure modes

- **WS unavailable (Vercel/blocked):** polling fallback, labelled; backoff on errors.
- **Offline:** banner + last saved snapshot; auto-resume on reconnect.
- **No DB:** in-memory mode, health endpoint + admin dashboard say so.
- **LLM down/rate-limited/no keys:** template commentary; Ask unaffected.
- **Clock skew:** clients never compute seq themselves for scoring — server snapshot/balls
  are authoritative; client only merges by seq.
- **Prediction race at over boundary:** server validates against its own deterministic
  target at request time; locked → 409 with a clear message.

## Scaling notes (walkthrough)

What breaks first at 100k fans: (1) WS fan-out on one process → shard by match, Redis
pub/sub between instances, or move live transport to a dedicated realtime service;
(2) polling load on serverless → CDN-cache snapshot for 1–2 s (deterministic state makes
this safe: same response for everyone in the window); (3) chat write rate → queue +
batch persistence; (4) leaderboard aggregation → materialised counters. The deterministic
engine itself scales trivially: state derivation is O(retained window) per cold instance
and cacheable per seq.
