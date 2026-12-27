# Krikbuzz Live v2 — Walkthrough Prep

Concise spoken-style answers grounded in this codebase. Every claim below maps to real code.

**1. What did you build?**
"A full cricket platform — live match centre, predictions, moderated fan chat, grounded Ask
the Match, fantasy XI builder, news/series/teams/players/rankings — in React + TypeScript
with an Express API. It deploys two ways: Vercel serverless, or self-hosted with true
WebSockets. The demo match is simulated and every static dataset is labelled demo data."

**2. How does the live match work without a simulator process?**
"The engine is deterministic and time-based. Ball sequence is a function of wall-clock time —
one ball every 2.5 seconds from a fixed epoch — and each outcome comes from a PRNG seeded by
that sequence number. So any process, including a cold Vercel function, computes the identical
score. There's no interval to keep alive and no shared state to disagree about."

**3. How does reconnect replay work?**
"The client remembers the last ball seq it saw. On reconnect it sends `since=<seq>` — over
WebSocket in self-host mode, or `GET balls?since=` when polling. The server returns every
later ball in order; the client merges by seq and dedupes. Because balls are deterministic,
replay can never have gaps or conflicts."

**4. Why polling on Vercel instead of WebSockets?**
"Serverless functions can't hold a socket server or an interval. So the client tries
WebSocket first, falls back to polling every two seconds with backoff, and the header labels
which transport is actually live — 'Live (WebSocket)' versus 'Live (polling)'. Same engine,
same contract, honest labelling."

**5. How do predictions lock and settle with no writer process?**
"Only the next over is open; the server validates innings/over against its deterministic
state and rejects locked overs and duplicates with 409. Settlement is derived on read: if the
predicted over is complete in the ball sequence, points are computed — 10 exact bucket, 3
adjacent, 0 otherwise. Every instance derives the same leaderboard."

**6. How do you stop the AI inventing stats?**
"Two places. Ask the Match computes facts from balls first and assembles the answer only from
those facts; unsupported or future questions get an explicit refusal. Commentary always has a
deterministic template line; an optional LLM line may replace it only if every number in it
is in the allowed fact set, otherwise it's discarded. Sources are labelled in the UI."

**7. What happens when the AI provider is down or there's no key?**
"Nothing breaks. Commentary falls through Groq to Gemini to the template, and the template is
published first, so the feed never waits. Ask needs no LLM at all. The app runs fully with
zero AI keys — that was a requirement, because a judge shouldn't see a broken app due to a
third-party quota."

**8. Chat moderation and rate limiting?**
"Moderation is a write-path gate: a lexicon check runs before storage or broadcast, abuse
gets HTTP 422 and is never persisted. A sliding-window limiter allows 5 messages per 10
seconds per user, then 429. Both are covered by contract tests."

**9. Auth and roles?**
"bcrypt-hashed passwords, stateless JWTs, roles enforced server-side — the admin simulate
endpoint returns 403 for fans. Demo fan/admin accounts are seeded from env-overridable
defaults, documented as change-in-production."

**10. Where does data live? What if there's no database?**
"Users, predictions and chat go through a Store interface: Prisma/PostgreSQL when
DATABASE_URL is set, in-memory otherwise. Balls aren't stored at all — they're derived.
Health and the admin dashboard report which mode you're in, because in-memory on Vercel
resets on cold starts and I won't pretend otherwise."

**11. Admin simulate returns 501 on Vercel — isn't that a missing feature?**
"It's an honest refusal. Simulate advances a manual offset, which only makes sense in one
persistent process; on serverless, instances would fork reality. Balls still advance every
2.5 seconds deterministically. I'd rather return a clear 501 than fake it."

**12. How would real cricket data plug in?**
"One adapter module, `src/cricketApi.ts`, gated on `CRICKET_API_KEY`. Provider payloads map
into the same Ball/Scoreboard shapes, seq is assigned at ingest and balls get persisted, so
replay, predictions and Ask work unchanged. TTL caching and quota budgeting sit in front of
the provider; on provider failure we serve last-known state labelled stale — never invented
scores. No scraping."

**13. What breaks first at 100,000 fans?**
"WebSocket fan-out on one process first — I'd shard by match with Redis pub/sub or a
dedicated realtime service. Polling load second — but deterministic state is CDN-cacheable
for a second or two since everyone in that window gets the identical response. Then chat
write rate and leaderboard aggregation. The engine itself is the easy part: state derivation
is bounded by a retention window and cacheable per seq."

**14. Testing?**
"34 Vitest tests: unit tests for determinism — two independent engines agree ball-for-ball —
scoring, moderation, grounded ask; contract tests over the real Express app and WS hub:
health, auth, prediction locking/duplicate/settlement, chat 422 and 429, simulate 403/201,
WS replay order, and the Vercel serverless entry including the simulate 501. Plus typecheck,
production build, and a smoke script against the running server."

**15. Biggest trade-off you made?**
"Determinism over control: the demo timeline is fixed — no pause or rewind — in exchange for
serverless correctness and perfect replay. And demo data everywhere static, clearly
labelled, instead of scraping or inventing 'real' stats. Honesty was a feature, not a
limitation I hid."
