import { randomUUID } from 'node:crypto';
import type { Ball, Bucket, MatchState, Prediction, Scoreboard } from './types.js';
import type { Store } from './store.js';
import { AWAY_TEAM, HOME_TEAM, battingOrder, battingTeam, bowlerForOver, bowlingTeam } from './teams.js';
import { templateCommentary, llmCommentary } from './commentary.js';

export const BUCKETS: Bucket[] = ['0-5', '6-10', '11+'];
export const bucketOf = (runs: number): Bucket => (runs <= 5 ? '0-5' : runs <= 10 ? '6-10' : '11+');
export function pointsFor(picked: Bucket, actualRuns: number): number {
  const actual = bucketOf(actualRuns);
  if (picked === actual) return 10;
  return Math.abs(BUCKETS.indexOf(picked) - BUCKETS.indexOf(actual)) === 1 ? 3 : 0;
}

/**
 * DETERMINISTIC TIME-BASED DEMO ENGINE (dual-mode core).
 *
 * One demo ball every BALL_INTERVAL_MS from a fixed epoch. Ball `seq` is a
 * pure function of wall-clock time, and each ball's outcome comes from a
 * PRNG seeded by `seq`. Every process — a laptop, a persistent Node server,
 * or any Vercel serverless instance — therefore computes the IDENTICAL
 * match state for a given moment, with no shared memory and no database
 * writes for balls. Replay is trivially gap-free: balls?since=N is a
 * deterministic slice, recomputed identically anywhere.
 *
 * Local/self-host mode additionally streams those balls over WebSockets;
 * Vercel mode serves them via polling. Same engine, same contract.
 */
export const DEMO_EPOCH_MS = Date.UTC(2026, 11, 27, 0, 0, 0); // 27 Dec 2026 00:00 UTC
export const BALL_INTERVAL_MS = 2500;

export const seqAtTime = (nowMs: number, epoch = DEMO_EPOCH_MS) =>
  Math.max(0, Math.floor((nowMs - epoch) / BALL_INTERVAL_MS) + 1);
export const timeOfSeq = (seq: number, epoch = DEMO_EPOCH_MS) => epoch + (seq - 1) * BALL_INTERVAL_MS;

/** mulberry32 PRNG seeded per ball — same seq, same outcome, everywhere. */
function rngForSeq(seq: number): () => number {
  let a = (seq * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const oversStr = (legal: number) => `${Math.floor(legal / 6)}.${legal % 6}`;

interface SimState {
  cycle: number; innings: number; target: number | null;
  runs: number; wickets: number; legal: number;
  inn1: { runs: number; wickets: number; legal: number } | null;
}

interface Outcome {
  batterRuns: number; extraRuns: number;
  extraType: Ball['extraType']; isLegal: boolean; isWicket: boolean; wicketType: string | null;
}

function rollOutcome(rng: () => number): Outcome {
  const r = rng();
  const base = { extraRuns: 0, extraType: null, isLegal: true, isWicket: false, wicketType: null } as const;
  if (r < 0.03) return { ...base, batterRuns: 0, extraRuns: 1, extraType: 'wide', isLegal: false };
  if (r < 0.045) return { ...base, batterRuns: 0, extraRuns: 1, extraType: 'no-ball', isLegal: false };
  if (r < 0.055) return { ...base, batterRuns: 0, extraRuns: 1, extraType: 'bye' };
  if (r < 0.30) return { ...base, batterRuns: 0 };
  if (r < 0.62) return { ...base, batterRuns: 1 };
  if (r < 0.72) return { ...base, batterRuns: 2 };
  if (r < 0.745) return { ...base, batterRuns: 3 };
  if (r < 0.865) return { ...base, batterRuns: 4 };
  if (r < 0.925) return { ...base, batterRuns: 6 };
  const types = ['bowled', 'caught', 'lbw', 'run out', 'stumped'];
  return { ...base, batterRuns: 0, isWicket: true, wicketType: types[Math.floor(rng() * types.length)] };
}

export type EngineEvent =
  | { type: 'ball'; ball: Ball; scoreboard: Scoreboard }
  | { type: 'commentary'; seq: number; commentary: string; commentarySource: 'llm' | 'template' }
  | { type: 'leaderboard' };

export interface EngineOptions {
  now?: () => number;
  epoch?: number;
  /** Allow LLM commentary upgrade (persistent mode only; off on Vercel). */
  llmCommentaryEnabled?: boolean;
}

export class MatchEngine {
  onEvent: (e: EngineEvent) => void = () => {};
  private balls: Ball[] = []; // deterministic cache, index = seq-1
  private state: SimState = { cycle: 1, innings: 1, target: null, runs: 0, wickets: 0, legal: 0, inn1: null };
  private timer: NodeJS.Timeout | null = null;
  private lastBroadcastSeq = 0;
  private manualOffset = 0; // admin simulate in persistent mode only
  private now: () => number;
  private epoch: number;

  constructor(private store: Store, private matchId = 'demo', opts: EngineOptions = {}) {
    this.now = opts.now ?? (() => Date.now());
    this.epoch = opts.epoch ?? DEMO_EPOCH_MS;
    this.llmEnabled = opts.llmCommentaryEnabled ?? !process.env.VERCEL;
  }
  private llmEnabled: boolean;

  currentSeq(): number {
    return seqAtTime(this.now(), this.epoch) + this.manualOffset;
  }

  /**
   * Materialise deterministic balls up to `seq` (incremental cache).
   * Fast-forward: balls older than the retention window are simulated for
   * state only (no object/commentary allocation), so a cold serverless
   * instance months after the epoch still materialises in milliseconds.
   * Retained window (1200 balls ≈ 50 min) covers the current cycle,
   * replay and prediction settlement; older over outcomes are recomputed
   * deterministically on demand (see overRuns).
   */
  ensureUpTo(seq: number): Ball[] {
    const retainFrom = seq - 1200;
    for (let i = Math.max(0, retainFrom - 1300); i < retainFrom - 1; i += 1) delete this.balls[i];
    while (this.balls.length < seq) {
      const next = this.balls.length + 1;
      this.step(next, next > retainFrom);
    }
    return this.balls;
  }

  /** Recompute an old over's runs deterministically (post-retention). */
  private overRuns(cycle: number, innings: number, over: number): number {
    const ghost = new MatchEngine(this.store, this.matchId, {
      now: this.now, epoch: this.epoch, llmCommentaryEnabled: false,
    });
    // Simulate until the target cycle/innings/over is complete.
    let seq = 0;
    let runs = 0;
    for (;;) {
      seq += 1;
      const before = { ...ghost.state };
      const ball = ghost.step(seq, false, true);
      if (ball && ball.cycle === cycle && ball.innings === innings && ball.over === over) {
        runs += ball.totalRuns;
      }
      if (ghost.state.cycle > cycle) break;
      if (ghost.state.cycle === cycle && ghost.state.innings > innings) break;
      if (seq > this.currentSeq() + 5000) break;
      void before;
    }
    return runs;
  }

  private step(seq: number, retain = true, forceBall = false): Ball {
    const s = this.state;
    // Innings / cycle transition before bowling this ball.
    const inningsDone = s.legal >= 120 || s.wickets >= 10 ||
      (s.innings === 2 && s.target !== null && s.runs >= s.target);
    if (inningsDone && this.balls.length > 0) {
      if (s.innings === 1) {
        s.inn1 = { runs: s.runs, wickets: s.wickets, legal: s.legal };
        s.innings = 2; s.target = s.runs + 1;
      } else {
        s.cycle += 1; s.innings = 1; s.target = null; s.inn1 = null;
      }
      s.runs = 0; s.wickets = 0; s.legal = 0;
    }
    const over = Math.min(20, Math.floor(s.legal / 6) + 1);
    const order = battingOrder(s.innings);
    const batter = order[Math.min(10, s.wickets + (s.legal % 2))];
    const outcome = rollOutcome(rngForSeq(seq));
    const legalBefore = s.legal;

    if (!retain && !forceBall) {
      // State-only fast-forward: advance counters, keep an array hole.
      s.runs += outcome.batterRuns + outcome.extraRuns;
      if (outcome.isWicket) s.wickets += 1;
      if (outcome.isLegal) s.legal += 1;
      this.balls.length = seq;
      return undefined as unknown as Ball;
    }
    const ball: Ball = {
      seq, matchId: this.matchId, cycle: s.cycle, innings: s.innings, over,
      ballInOver: outcome.isLegal ? ((legalBefore + 1) % 6 === 0 ? 6 : (legalBefore + 1) % 6) : legalBefore % 6,
      isLegal: outcome.isLegal, batter, bowler: bowlerForOver(s.innings, over),
      batterRuns: outcome.batterRuns, extraRuns: outcome.extraRuns, extraType: outcome.extraType,
      totalRuns: outcome.batterRuns + outcome.extraRuns,
      isWicket: outcome.isWicket, wicketType: outcome.wicketType,
      commentary: null, commentarySource: null,
      createdAt: new Date(timeOfSeq(seq, this.epoch)).toISOString(),
    };
    // Template commentary from pre-ball scoreboard facts (deterministic).
    ball.commentary = templateCommentary(ball, {
      battingTeam: battingTeam(s.innings),
      runs: s.runs, wickets: s.wickets,
    } as Scoreboard);
    ball.commentarySource = 'template';
    s.runs += outcome.batterRuns + outcome.extraRuns;
    if (outcome.isWicket) s.wickets += 1;
    if (outcome.isLegal) s.legal += 1;
    this.balls[seq - 1] = ball;
    this.balls.length = Math.max(this.balls.length, seq);
    return ball;
  }

  private matchState(seq: number): MatchState {
    this.ensureUpTo(seq);
    return {
      id: this.matchId, name: 'Krikbuzz Demo T20 — simulated match',
      homeTeam: HOME_TEAM, awayTeam: AWAY_TEAM, status: 'live',
      cycle: this.state.cycle, innings: this.state.innings,
      target: this.state.target, lastSeq: seq,
    };
  }

  scoreboard(seq = this.currentSeq()): Scoreboard {
    this.ensureUpTo(seq);
    const s = this.state;
    const cycleBalls = this.balls.filter((b) => b.cycle === s.cycle && b.seq <= seq);
    return deriveScoreboard(this.matchState(seq), cycleBalls, s.inn1);
  }

  cycleBalls(seq = this.currentSeq()): Ball[] {
    this.ensureUpTo(seq);
    return this.balls.filter((b) => b.cycle === this.state.cycle && b.seq <= seq);
  }

  ballsSince(since: number, limit = 1000): Ball[] {
    const seq = this.currentSeq();
    this.ensureUpTo(seq);
    return this.balls.filter((b) => b.seq > since && b.seq <= seq).slice(-limit);
  }

  snapshot() {
    const seq = this.currentSeq();
    const match = this.matchState(seq);
    const cycleBalls = this.cycleBalls(seq);
    return {
      id: match.id, name: match.name, homeTeam: match.homeTeam, awayTeam: match.awayTeam,
      status: match.status, cycle: match.cycle, innings: match.innings, target: match.target,
      lastSeq: seq, isDemo: true,
      transport: process.env.VERCEL ? 'polling' : 'websocket-or-polling',
      scoreboard: deriveScoreboard(match, cycleBalls, this.state.inn1),
      recentBalls: cycleBalls.slice(-60),
    };
  }

  /**
   * Admin simulate: persistent mode advances a manual offset so the next
   * deterministic ball is revealed immediately. On Vercel (stateless
   * instances would disagree) it honestly refuses — see app.ts 501.
   */
  simulate(): Ball {
    this.manualOffset += 1;
    const seq = this.currentSeq();
    this.ensureUpTo(seq);
    const ball = this.balls[seq - 1];
    this.broadcastBall(ball);
    return ball;
  }

  private broadcastBall(ball: Ball) {
    this.lastBroadcastSeq = Math.max(this.lastBroadcastSeq, ball.seq);
    const sb = this.scoreboard(ball.seq);
    this.onEvent({ type: 'ball', ball, scoreboard: sb });
    if (this.llmEnabled) {
      void llmCommentary(ball, sb).then((line) => {
        if (line) this.onEvent({ type: 'commentary', seq: ball.seq, commentary: line, commentarySource: 'llm' });
      }).catch(() => { /* template already published */ });
    }
  }

  /** Persistent-mode ticker: broadcast each new deterministic ball as time passes. */
  start(pollMs = 400) {
    if (this.timer) return;
    this.lastBroadcastSeq = this.currentSeq();
    this.timer = setInterval(() => {
      const seq = this.currentSeq();
      while (this.lastBroadcastSeq < seq) {
        const next = this.lastBroadcastSeq + 1;
        this.ensureUpTo(next);
        this.broadcastBall(this.balls[next - 1]);
      }
    }, pollMs);
    this.timer.unref?.();
  }
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; }

  /* ------------------------------------------------------ predictions */

  async placePrediction(userId: string, innings: number, over: number, bucket: Bucket):
    Promise<{ prediction: Prediction } | { error: string; status: number }> {
    const sb = this.scoreboard();
    const target = sb.predictionTarget;
    if (!target || target.innings !== innings || target.over !== over) {
      return { error: 'Predictions for that over are locked or not open yet', status: 409 };
    }
    const mine = await this.store.predictionsForUser(this.matchId, userId);
    if (mine.some((p) => p.cycle === sb.cycle && p.innings === innings && p.over === over)) {
      return { error: 'You already predicted this over', status: 409 };
    }
    const prediction: Prediction = {
      id: randomUUID(), userId, matchId: this.matchId, cycle: sb.cycle,
      innings, over, bucket, awardedPoints: null, status: 'pending',
      createdAt: new Date(this.now()).toISOString(),
    };
    await this.store.createPrediction(prediction);
    return { prediction };
  }

  /**
   * Settlement is DERIVED from deterministic balls on read — no writer
   * process needed, so serverless instances agree on points too.
   */
  decoratePrediction(p: Prediction): Prediction {
    if (p.status === 'settled') return p;
    const seq = this.currentSeq();
    this.ensureUpTo(seq);
    const overBalls = this.balls.filter(
      (b) => b.cycle === p.cycle && b.innings === p.innings && b.over === p.over && b.seq <= seq,
    );
    const legal = overBalls.filter((b) => b.isLegal).length;
    const cycleOver = p.cycle < this.state.cycle;
    const inningsOver = p.cycle === this.state.cycle && p.innings < this.state.innings;
    if (legal >= 6 || inningsOver || cycleOver) {
      const runs = overBalls.length
        ? overBalls.reduce((s, b) => s + b.totalRuns, 0)
        : this.overRuns(p.cycle, p.innings, p.over);
      return { ...p, status: 'settled', awardedPoints: pointsFor(p.bucket, runs) };
    }
    return p;
  }

  async leaderboard() {
    const preds = (await this.store.predictionsForMatch(this.matchId)).map((p) => this.decoratePrediction(p));
    const byUser = new Map<string, { points: number; predictions: number; correct: number }>();
    for (const p of preds) {
      const row = byUser.get(p.userId) ?? { points: 0, predictions: 0, correct: 0 };
      row.predictions += 1;
      row.points += p.awardedPoints ?? 0;
      if (p.awardedPoints === 10) row.correct += 1;
      byUser.set(p.userId, row);
    }
    const rows = [];
    for (const [userId, agg] of byUser) {
      const user = await this.store.userById(userId);
      rows.push({ userId, name: user?.name ?? 'Fan', ...agg });
    }
    return rows
      .sort((a, b) => b.points - a.points || b.correct - a.correct)
      .map((r, i) => ({ rank: i + 1, ...r }));
  }
}

/** Derive the scoreboard purely from balls of the current cycle. */
export function deriveScoreboard(
  match: MatchState,
  cycleBalls: Ball[],
  inn1?: { runs: number; wickets: number; legal: number } | null,
): Scoreboard {
  const inn = match.innings;
  const cur = cycleBalls.filter((b) => b.innings === inn);
  const runs = cur.reduce((s, b) => s + b.totalRuns, 0);
  const wickets = cur.filter((b) => b.isWicket).length;
  const legal = cur.filter((b) => b.isLegal).length;
  const currentOver = Math.min(20, Math.floor(legal / 6) + 1);
  const ballsLeft = 120 - legal;
  const inn1Balls = cycleBalls.filter((b) => b.innings === 1);
  const innings1 = inn === 2
    ? inn1
      ? { runs: inn1.runs, wickets: inn1.wickets, overs: oversStr(inn1.legal) }
      : inn1Balls.length
        ? {
            runs: inn1Balls.reduce((s, b) => s + b.totalRuns, 0),
            wickets: inn1Balls.filter((b) => b.isWicket).length,
            overs: oversStr(inn1Balls.filter((b) => b.isLegal).length),
          }
        : null
    : null;
  const predictionTarget =
    legal === 0 ? { innings: inn, over: 1 }
    : currentOver < 20 ? { innings: inn, over: currentOver + 1 }
    : null;
  return {
    cycle: match.cycle, innings: inn, runs, wickets, legalBalls: legal,
    overs: oversStr(legal),
    runRate: legal ? Math.round((runs / (legal / 6)) * 100) / 100 : 0,
    target: match.target,
    requiredRunRate:
      match.target !== null && ballsLeft > 0
        ? Math.round(((match.target - runs) / (ballsLeft / 6)) * 100) / 100
        : null,
    battingTeam: battingTeam(inn), bowlingTeam: bowlingTeam(inn),
    currentOver,
    thisOver: cur.filter((b) => b.over === currentOver && legal % 6 !== 0),
    predictionTarget, innings1,
    lastBallAt: cycleBalls.length ? cycleBalls[cycleBalls.length - 1].createdAt : null,
  };
}
