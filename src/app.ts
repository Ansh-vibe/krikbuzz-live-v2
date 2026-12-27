import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import type { Store } from './store.js';
import type { MatchEngine } from './engine.js';
import { moderate, RateLimiter } from './moderation.js';
import { answerQuestion } from './ask.js';
import { cricketApiStatus } from './cricketApi.js';
import type { Role, User } from './types.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request { user?: { id: string; email: string; name: string; role: Role } }
  }
}

const JWT_SECRET = () => process.env.JWT_SECRET || 'krikbuzz-dev-secret-change-in-production';
const publicUser = (u: User) => ({ id: u.id, email: u.email, name: u.name, role: u.role });
const sign = (u: User) => jwt.sign(publicUser(u), JWT_SECRET(), { expiresIn: '7d' });

export interface AppDeps {
  store: Store;
  engine: MatchEngine;
  broadcast?: (payload: unknown) => void;
  clientCount?: () => number;
}

export function createApp({ store, engine, broadcast, clientCount }: AppDeps) {
  const app = express();
  app.use(helmet({ contentSecurityPolicy: false }));
  const origins = (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (origins.length) app.use(cors({ origin: origins }));
  app.use(express.json({ limit: '32kb' }));

  const chatLimiter = new RateLimiter(5, 10_000);

  const authRequired = (req: Request, res: Response, next: NextFunction) => {
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    try {
      req.user = jwt.verify(token, JWT_SECRET()) as Request['user'];
      next();
    } catch {
      res.status(401).json({ error: 'Login required' });
    }
  };
  const adminOnly = (req: Request, res: Response, next: NextFunction) => {
    if (req.user?.role !== 'admin') { res.status(403).json({ error: 'Admin only' }); return; }
    next();
  };

  /* ------------------------------------------------------------ health */
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      storage: store.mode,
      dataMode: cricketApiStatus().mode,
      wsClients: clientCount?.() ?? 0,
      transport: process.env.VERCEL ? 'polling (serverless)' : 'websocket + polling fallback',
    });
  });

  /* -------------------------------------------------------------- auth */
  const signupSchema = z.object({
    email: z.string().email(), password: z.string().min(6), name: z.string().min(1).max(60),
  });
  app.post('/api/auth/signup', async (req, res, next) => {
    try {
      const parsed = signupSchema.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'Valid email, name and a 6+ character password are required' }); return; }
      const email = parsed.data.email.toLowerCase();
      if (await store.userByEmail(email)) { res.status(409).json({ error: 'An account with that email already exists' }); return; }
      const user: User = {
        id: randomUUID(), email, name: parsed.data.name.trim(), role: 'fan',
        passwordHash: await bcrypt.hash(parsed.data.password, 10),
        createdAt: new Date().toISOString(),
      };
      await store.createUser(user);
      res.status(201).json({ token: sign(user), user: publicUser(user) });
    } catch (e) { next(e); }
  });

  app.post('/api/auth/login', async (req, res, next) => {
    try {
      const parsed = z.object({ email: z.string().email(), password: z.string().min(1) }).safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'Email and password are required' }); return; }
      const user = await store.userByEmail(parsed.data.email.toLowerCase());
      if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
        res.status(401).json({ error: 'Invalid email or password' }); return;
      }
      res.json({ token: sign(user), user: publicUser(user) });
    } catch (e) { next(e); }
  });

  app.get('/api/auth/me', authRequired, (req, res) => res.json({ user: req.user }));

  /* ----------------------------------------------------------- matches */
  app.get('/api/matches', async (_req, res, next) => {
    try {
      const snap = engine.snapshot();
      res.json({ matches: snap ? [snap] : [] });
    } catch (e) { next(e); }
  });

  app.get('/api/matches/:id', async (req, res, next) => {
    try {
      if ((req.params.id as string) !== 'demo') { res.status(404).json({ error: 'Match not found' }); return; }
      const snap = engine.snapshot();
      if (!snap) { res.status(404).json({ error: 'Match not found' }); return; }
      res.json(snap);
    } catch (e) { next(e); }
  });

  app.get('/api/matches/:id/balls', async (req, res, next) => {
    try {
      if ((req.params.id as string) !== 'demo') { res.status(404).json({ error: 'Match not found' }); return; }
      const since = Math.max(0, Number(req.query.since ?? 0) || 0);
      const balls = engine.ballsSince(since, 1000);
      res.json({ balls });
    } catch (e) { next(e); }
  });

  /* ------------------------------------------------------- predictions */
  app.post('/api/matches/:id/predictions', authRequired, async (req, res, next) => {
    try {
      const parsed = z.object({
        innings: z.number().int().min(1).max(2),
        over: z.number().int().min(1).max(20),
        bucket: z.enum(['0-5', '6-10', '11+']),
      }).safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'innings, over and a valid bucket are required' }); return; }
      const result = await engine.placePrediction(req.user!.id, parsed.data.innings, parsed.data.over, parsed.data.bucket);
      if ('error' in result) { res.status(result.status).json({ error: result.error }); return; }
      res.status(201).json({ prediction: result.prediction });
    } catch (e) { next(e); }
  });

  app.get('/api/matches/:id/predictions/me', authRequired, async (req, res, next) => {
    try {
      res.json({ predictions: (await store.predictionsForUser((req.params.id as string), req.user!.id)).map((p) => engine.decoratePrediction(p)) });
    } catch (e) { next(e); }
  });

  app.get('/api/matches/:id/leaderboard', async (_req, res, next) => {
    try { res.json({ leaderboard: await engine.leaderboard() }); } catch (e) { next(e); }
  });

  /* -------------------------------------------------------------- chat */
  app.get('/api/matches/:id/chat', async (req, res, next) => {
    try {
      const messages = await store.recentChat((req.params.id as string), 100);
      res.json({ messages: messages.map((m) => ({ ...m, user: { name: m.userName } })) });
    } catch (e) { next(e); }
  });

  app.post('/api/matches/:id/chat', authRequired, async (req, res, next) => {
    try {
      const parsed = z.object({ text: z.string().min(1).max(500) }).safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'Message text is required (max 500 chars)' }); return; }
      if (!chatLimiter.allow(req.user!.id)) {
        res.status(429).json({ error: 'Slow down — max 5 messages per 10 seconds.' }); return;
      }
      const verdict = moderate(parsed.data.text);
      if (!verdict.ok) { res.status(422).json({ error: verdict.reason }); return; }
      const message = {
        id: randomUUID(), matchId: (req.params.id as string), userId: req.user!.id,
        userName: req.user!.name, text: parsed.data.text.trim(),
        createdAt: new Date().toISOString(),
      };
      await store.addChat(message);
      broadcast?.({ type: 'chat', message: { ...message, user: { name: message.userName } } });
      res.status(201).json({ message: { ...message, user: { name: message.userName } } });
    } catch (e) { next(e); }
  });

  /* --------------------------------------------------------------- ask */
  app.post('/api/matches/:id/ask', async (req, res, next) => {
    try {
      const parsed = z.object({ question: z.string().min(1).max(300) }).safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ error: 'A question is required' }); return; }
      if ((req.params.id as string) !== 'demo') { res.status(404).json({ error: 'Match not found' }); return; }
      const cycleBalls = engine.cycleBalls();
      const sb = engine.scoreboard();
      res.json({ answer: answerQuestion(parsed.data.question, sb, cycleBalls) });
    } catch (e) { next(e); }
  });

  /* ------------------------------------------------------------- admin */
  app.post('/api/matches/:id/simulate', authRequired, adminOnly, async (req, res, next) => {
    try {
      if ((req.params.id as string) !== 'demo') { res.status(404).json({ error: 'Match not found' }); return; }
      if (process.env.VERCEL) {
        res.status(501).json({ error: 'Simulate needs persistent (self-host) mode: on Vercel the demo engine is deterministic from wall-clock time, so balls advance automatically every 2.5s and cannot be forced per-instance.' });
        return;
      }
      const ball = engine.simulate();
      res.status(201).json({ ball });
    } catch (e) { next(e); }
  });

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

  /* ------------------------------------------- static frontend (SPA) */
  const clientDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist-client');
  if (fs.existsSync(clientDir)) {
    app.use(express.static(clientDir, { maxAge: '1h', index: false }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/ws')) { next(); return; }
      res.sendFile(path.join(clientDir, 'index.html'));
    });
  }

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[error]', err.message);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

/** Seed demo fan/admin accounts (idempotent). Passwords from env with demo defaults. */
export async function seedDemoUsers(store: Store) {
  const seeds = [
    { email: process.env.FAN_EMAIL || 'fan@krikbuzz.live', password: process.env.FAN_PASSWORD || 'Fan@12345', name: 'Demo Fan', role: 'fan' as Role },
    { email: process.env.ADMIN_EMAIL || 'admin@krikbuzz.live', password: process.env.ADMIN_PASSWORD || 'Admin@12345', name: 'Demo Admin', role: 'admin' as Role },
  ];
  for (const s of seeds) {
    if (!(await store.userByEmail(s.email))) {
      await store.createUser({
        id: randomUUID(), email: s.email.toLowerCase(), name: s.name, role: s.role,
        passwordHash: await bcrypt.hash(s.password, 10), createdAt: new Date().toISOString(),
      });
    }
  }
}
