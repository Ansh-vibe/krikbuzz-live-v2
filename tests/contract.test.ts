import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createServer, type Server } from 'node:http';
import WebSocket from 'ws';
import { MemoryStore } from '../src/store.js';
import { MatchEngine, DEMO_EPOCH_MS, BALL_INTERVAL_MS } from '../src/engine.js';
import { createApp, seedDemoUsers } from '../src/app.js';
import { attachHub } from '../src/hub.js';

/**
 * Mandatory contract tests, run against the real Express app + WS hub with
 * an injectable clock so prediction locking/settlement are deterministic.
 */
let nowMs = DEMO_EPOCH_MS + BALL_INTERVAL_MS * 30; // 31 balls in
const store = new MemoryStore();
const engine = new MatchEngine(store, 'demo', { now: () => nowMs, llmCommentaryEnabled: false });
let server: Server;
let base = '';
let fanToken = '';
let adminToken = '';

beforeAll(async () => {
  await store.init();
  await seedDemoUsers(store);
  let broadcast: (p: unknown) => void = () => {};
  const app = createApp({ store, engine, broadcast: (p) => broadcast(p) });
  server = createServer(app);
  const hub = attachHub(server, store, engine);
  broadcast = hub.broadcast;
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const addr = server.address();
  base = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`;
});
afterAll(async () => {
  engine.stop();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('health + matches contract', () => {
  it('GET /api/health returns ok with honest mode labels', async () => {
    const res = await request(base).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.storage).toBe('memory');
    expect(res.body.dataMode).toBe('demo');
  });
  it('GET /api/matches returns the demo match snapshot', async () => {
    const res = await request(base).get('/api/matches');
    expect(res.status).toBe(200);
    expect(res.body.matches[0].id).toBe('demo');
    expect(res.body.matches[0].isDemo).toBe(true);
    expect(res.body.matches[0].scoreboard.runs).toBeGreaterThanOrEqual(0);
  });
  it('GET /api/matches/demo snapshot has scoreboard + recent balls', async () => {
    const res = await request(base).get('/api/matches/demo');
    expect(res.status).toBe(200);
    expect(res.body.lastSeq).toBe(engine.currentSeq());
    expect(res.body.recentBalls.length).toBeGreaterThan(0);
  });
  it('GET balls?since returns only later balls, in order', async () => {
    const since = engine.currentSeq() - 5;
    const res = await request(base).get(`/api/matches/demo/balls?since=${since}`);
    expect(res.status).toBe(200);
    expect(res.body.balls).toHaveLength(5);
    expect(res.body.balls[0].seq).toBe(since + 1);
    const seqs = res.body.balls.map((b: { seq: number }) => b.seq);
    expect(seqs).toEqual([...seqs].sort((a, b) => a - b));
  });
  it('unknown match 404s', async () => {
    expect((await request(base).get('/api/matches/nope')).status).toBe(404);
    expect((await request(base).get('/api/matches/nope/balls')).status).toBe(404);
  });
});

describe('auth contract', () => {
  it('signup returns token+user, duplicate 409, weak input 400', async () => {
    const res = await request(base).post('/api/auth/signup')
      .send({ email: 'newfan@test.dev', password: 'secret123', name: 'New Fan' });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.role).toBe('fan');
    expect(res.body.user.passwordHash).toBeUndefined();
    const dup = await request(base).post('/api/auth/signup')
      .send({ email: 'newfan@test.dev', password: 'secret123', name: 'Again' });
    expect(dup.status).toBe(409);
    const bad = await request(base).post('/api/auth/signup')
      .send({ email: 'not-an-email', password: 'x', name: '' });
    expect(bad.status).toBe(400);
  });
  it('demo fan + admin login work; wrong password 401', async () => {
    const fan = await request(base).post('/api/auth/login')
      .send({ email: 'fan@krikbuzz.live', password: 'Fan@12345' });
    expect(fan.status).toBe(200);
    fanToken = fan.body.token;
    const admin = await request(base).post('/api/auth/login')
      .send({ email: 'admin@krikbuzz.live', password: 'Admin@12345' });
    expect(admin.status).toBe(200);
    expect(admin.body.user.role).toBe('admin');
    adminToken = admin.body.token;
    const wrong = await request(base).post('/api/auth/login')
      .send({ email: 'fan@krikbuzz.live', password: 'wrong-password' });
    expect(wrong.status).toBe(401);
  });
  it('/api/auth/me requires a token', async () => {
    expect((await request(base).get('/api/auth/me')).status).toBe(401);
    const me = await request(base).get('/api/auth/me').set('Authorization', `Bearer ${fanToken}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('fan@krikbuzz.live');
  });
});

describe('predictions: locking, duplicate, settlement, leaderboard', () => {
  it('rejects unauthenticated and locked-over predictions', async () => {
    const sb = engine.scoreboard();
    const target = sb.predictionTarget!;
    const unauth = await request(base).post('/api/matches/demo/predictions')
      .send({ innings: target.innings, over: target.over, bucket: '6-10' });
    expect(unauth.status).toBe(401);
    const locked = await request(base).post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: target.innings, over: 1, bucket: '6-10' });
    expect(locked.status).toBe(409);
  });

  it('accepts an open-over prediction, rejects duplicates, settles with points', async () => {
    const target = engine.scoreboard().predictionTarget!;
    const ok = await request(base).post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: target.innings, over: target.over, bucket: '6-10' });
    expect(ok.status).toBe(201);
    expect(ok.body.prediction.status).toBe('pending');

    const dup = await request(base).post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: target.innings, over: target.over, bucket: '0-5' });
    expect(dup.status).toBe(409);

    // Advance time well past that over: settlement is derived on read.
    nowMs += BALL_INTERVAL_MS * 40;
    const mine = await request(base).get('/api/matches/demo/predictions/me')
      .set('Authorization', `Bearer ${fanToken}`);
    expect(mine.status).toBe(200);
    const settled = mine.body.predictions.find((p: { over: number }) => p.over === target.over);
    expect(settled.status).toBe('settled');
    expect([0, 3, 10]).toContain(settled.awardedPoints);

    const board = await request(base).get('/api/matches/demo/leaderboard');
    expect(board.status).toBe(200);
    expect(board.body.leaderboard.length).toBeGreaterThan(0);
    expect(board.body.leaderboard[0].rank).toBe(1);
    expect(board.body.leaderboard[0].points).toBe(settled.awardedPoints);
  });
});

describe('chat moderation + rate limit', () => {
  it('clean chat 201 and appears in history', async () => {
    const res = await request(base).post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'What a match this is!' });
    expect(res.status).toBe(201);
    const hist = await request(base).get('/api/matches/demo/chat');
    expect(hist.body.messages.some((m: { text: string }) => m.text === 'What a match this is!')).toBe(true);
  });
  it('abusive chat is blocked with 422 and never stored', async () => {
    const res = await request(base).post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'you chutiya umpire' });
    expect(res.status).toBe(422);
    const hist = await request(base).get('/api/matches/demo/chat');
    expect(hist.body.messages.some((m: { text: string }) => m.text.includes('chutiya'))).toBe(false);
  });
  it('rate limit: 6th message in 10s gets 429', async () => {
    const signup = await request(base).post('/api/auth/signup')
      .send({ email: 'spammer@test.dev', password: 'secret123', name: 'Spammer' });
    const token = signup.body.token;
    let lastStatus = 0;
    for (let i = 0; i < 6; i += 1) {
      const res = await request(base).post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${token}`)
        .send({ text: `cheer number ${i}` });
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);
  });
  it('chat requires auth', async () => {
    const res = await request(base).post('/api/matches/demo/chat').send({ text: 'hello' });
    expect(res.status).toBe(401);
  });
});

describe('grounded ask', () => {
  it('answers score questions from stored data', async () => {
    const sb = engine.scoreboard();
    const res = await request(base).post('/api/matches/demo/ask').send({ question: 'What is the score?' });
    expect(res.status).toBe(200);
    expect(res.body.answer).toContain(`${sb.runs}/${sb.wickets}`);
  });
  it('refuses to predict the future', async () => {
    const res = await request(base).post('/api/matches/demo/ask')
      .send({ question: 'Who will win the next World Cup?' });
    expect(res.body.answer.toLowerCase()).toContain('cannot predict');
  });
});

describe('admin simulate', () => {
  it('fan gets 403, admin gets 201 with a ball', async () => {
    const fan = await request(base).post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${fanToken}`);
    expect(fan.status).toBe(403);
    const before = engine.currentSeq();
    const admin = await request(base).post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(admin.status).toBe(201);
    expect(admin.body.ball.seq).toBe(before + 1);
  });
});

describe('websocket replay', () => {
  it('replays missed balls in order after reconnect (since)', async () => {
    const since = engine.currentSeq() - 4;
    const wsUrl = base.replace('http', 'ws') + `/ws?matchId=demo&since=${since}`;
    const seqs = await new Promise<number[]>((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const got: number[] = [];
      const timer = setTimeout(() => { ws.close(); resolve(got); }, 2500);
      ws.on('message', (data) => {
        const msg = JSON.parse(String(data)) as { type: string; seq?: number };
        if (msg.type === 'ball' && msg.seq !== undefined) {
          got.push(msg.seq);
          if (got.length >= 4) { clearTimeout(timer); ws.close(); resolve(got); }
        }
      });
      ws.on('error', reject);
    });
    expect(seqs.slice(0, 4)).toEqual([since + 1, since + 2, since + 3, since + 4]);
  });
});

describe('serverless entry (Vercel mode)', () => {
  it('api/index handler serves health + matches + balls without listen/WS', async () => {
    process.env.VERCEL = '1';
    try {
      const { default: handler } = await import('../api/index.js');
      const health = await request(handler as never).get('/api/health');
      expect(health.status).toBe(200);
      expect(health.body.status).toBe('ok');
      expect(health.body.transport).toContain('polling');
      const matches = await request(handler as never).get('/api/matches');
      expect(matches.body.matches[0].id).toBe('demo');
      const balls = await request(handler as never).get('/api/matches/demo/balls?since=0');
      expect(balls.body.balls.length).toBeGreaterThan(0);
      // Simulate honestly refuses in serverless mode (needs admin auth first).
      const login = await request(handler as never).post('/api/auth/login')
        .send({ email: 'admin@krikbuzz.live', password: 'Admin@12345' });
      const sim = await request(handler as never).post('/api/matches/demo/simulate')
        .set('Authorization', `Bearer ${login.body.token}`);
      expect(sim.status).toBe(501);
      expect(sim.body.error).toContain('persistent');
    } finally {
      delete process.env.VERCEL;
    }
  });
});
