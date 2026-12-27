import { describe, expect, it } from 'vitest';
import { MatchEngine, bucketOf, pointsFor, seqAtTime, DEMO_EPOCH_MS, BALL_INTERVAL_MS } from '../src/engine.js';
import { MemoryStore } from '../src/store.js';
import { moderate, RateLimiter } from '../src/moderation.js';
import { answerQuestion } from '../src/ask.js';
import { templateCommentary, numbersGrounded } from '../src/commentary.js';

describe('prediction buckets and scoring', () => {
  it('buckets runs correctly', () => {
    expect(bucketOf(0)).toBe('0-5');
    expect(bucketOf(5)).toBe('0-5');
    expect(bucketOf(6)).toBe('6-10');
    expect(bucketOf(10)).toBe('6-10');
    expect(bucketOf(11)).toBe('11+');
    expect(bucketOf(36)).toBe('11+');
  });
  it('scores 10 exact, 3 adjacent, 0 otherwise', () => {
    expect(pointsFor('6-10', 8)).toBe(10);
    expect(pointsFor('0-5', 8)).toBe(3);
    expect(pointsFor('11+', 8)).toBe(3);
    expect(pointsFor('0-5', 20)).toBe(0);
    expect(pointsFor('11+', 2)).toBe(0);
  });
});

describe('deterministic time-based engine', () => {
  it('derives seq from wall-clock time', () => {
    expect(seqAtTime(DEMO_EPOCH_MS)).toBe(1);
    expect(seqAtTime(DEMO_EPOCH_MS + BALL_INTERVAL_MS - 1)).toBe(1);
    expect(seqAtTime(DEMO_EPOCH_MS + BALL_INTERVAL_MS)).toBe(2);
    expect(seqAtTime(DEMO_EPOCH_MS + BALL_INTERVAL_MS * 100)).toBe(101);
  });

  it('two independent engines agree ball-for-ball (serverless instances)', () => {
    const now = () => DEMO_EPOCH_MS + BALL_INTERVAL_MS * 500;
    const a = new MatchEngine(new MemoryStore(), 'demo', { now });
    const b = new MatchEngine(new MemoryStore(), 'demo', { now });
    expect(a.snapshot()).toEqual(b.snapshot());
    expect(a.ballsSince(450)).toEqual(b.ballsSince(450));
    expect(a.currentSeq()).toBe(501);
  });

  it('balls are sequenced, legal-ball accounting is correct, match loops', () => {
    const now = () => DEMO_EPOCH_MS + BALL_INTERVAL_MS * 3000;
    const e = new MatchEngine(new MemoryStore(), 'demo', { now });
    const balls = e.ballsSince(0, 5000);
    expect(balls.length).toBeGreaterThan(1000);
    for (let i = 1; i < balls.length; i += 1) expect(balls[i].seq).toBe(balls[i - 1].seq + 1);
    // cycles advance (match loops forever)
    expect(Math.max(...balls.map((b) => b.cycle))).toBeGreaterThan(2);
    // extras are not legal balls
    for (const b of balls.filter((x) => x.extraType === 'wide' || x.extraType === 'no-ball')) {
      expect(b.isLegal).toBe(false);
    }
    const sb = e.scoreboard();
    expect(sb.legalBalls).toBeLessThanOrEqual(120);
    expect(sb.wickets).toBeLessThanOrEqual(10);
  });

  it('scoreboard runs equal sum of current-innings ball runs', () => {
    const now = () => DEMO_EPOCH_MS + BALL_INTERVAL_MS * 800;
    const e = new MatchEngine(new MemoryStore(), 'demo', { now });
    const sb = e.scoreboard();
    const cur = e.cycleBalls().filter((b) => b.innings === sb.innings);
    expect(sb.runs).toBe(cur.reduce((s, b) => s + b.totalRuns, 0));
    expect(sb.wickets).toBe(cur.filter((b) => b.isWicket).length);
    expect(sb.legalBalls).toBe(cur.filter((b) => b.isLegal).length);
  });

  it('every ball has template commentary labelled honestly', () => {
    const now = () => DEMO_EPOCH_MS + BALL_INTERVAL_MS * 200;
    const e = new MatchEngine(new MemoryStore(), 'demo', { now });
    for (const b of e.ballsSince(0)) {
      expect(b.commentary).toBeTruthy();
      expect(b.commentarySource).toBe('template');
    }
  });
});

describe('moderation and rate limiting', () => {
  it('blocks abuse, allows clean chat', () => {
    expect(moderate('What a shot, brilliant!').ok).toBe(true);
    expect(moderate('you are a chutiya').ok).toBe(false);
    expect(moderate('fuck this umpire').ok).toBe(false);
  });
  it('rate limiter allows 5 per 10s then blocks', () => {
    const rl = new RateLimiter(5, 10_000);
    const t = 1_000_000;
    for (let i = 0; i < 5; i += 1) expect(rl.allow('u1', t + i)).toBe(true);
    expect(rl.allow('u1', t + 100)).toBe(false);
    expect(rl.allow('u2', t + 100)).toBe(true);
    expect(rl.allow('u1', t + 10_001)).toBe(true);
  });
});

describe('grounded ask', () => {
  const now = () => DEMO_EPOCH_MS + BALL_INTERVAL_MS * 400;
  const e = new MatchEngine(new MemoryStore(), 'demo', { now });
  const sb = e.scoreboard();
  const balls = e.cycleBalls();

  it('answers score from stored data', () => {
    const a = answerQuestion('What is the score?', sb, balls);
    expect(a).toContain(`${sb.runs}/${sb.wickets}`);
  });
  it('refuses future predictions honestly', () => {
    const a = answerQuestion('Who will win the next World Cup?', sb, balls);
    expect(a.toLowerCase()).toContain('cannot predict');
  });
  it('refuses unsupported questions', () => {
    const a = answerQuestion('What is the capital of France?', sb, balls);
    expect(a.toLowerCase()).toContain('only answer from the stored data');
  });
  it('top scorer answer matches computed data', () => {
    const cur = balls.filter((b) => b.innings === sb.innings);
    const map = new Map<string, number>();
    for (const b of cur) map.set(b.batter, (map.get(b.batter) ?? 0) + b.batterRuns);
    const top = [...map.entries()].sort((x, y) => y[1] - x[1])[0];
    const a = answerQuestion('Who is the top scorer?', sb, balls);
    if (top) expect(a).toContain(top[0]);
  });
});

describe('commentary grounding guard', () => {
  it('template commentary mentions the batter', () => {
    const line = templateCommentary(
      { batter: 'Arjun Rathore', bowler: 'Suraj Pandey', batterRuns: 4, totalRuns: 4, extraRuns: 0, extraType: null, isWicket: false, wicketType: null } as never,
      { battingTeam: 'Kanpur Kings', runs: 40, wickets: 2 } as never,
    );
    expect(line).toContain('Arjun Rathore');
    expect(line).toContain('FOUR');
  });
  it('numbersGrounded rejects invented numbers', () => {
    const allowed = new Set(['4', '44', '2']);
    expect(numbersGrounded('Four! Score 44/2.', allowed)).toBe(true);
    expect(numbersGrounded('His 100th fifty this season!', allowed)).toBe(false);
  });
});
