/**
 * Vercel serverless entry. No listen(), no WebSocket server, no interval —
 * the deterministic demo engine derives the current ball from wall-clock
 * time, so every instance agrees. Frontend falls back to polling
 * GET /api/matches/demo/balls?since=<seq> (labelled "Live (polling)").
 */
import { buildApp } from '../src/bootstrap.js';

const ready = buildApp();

// Express app is a (req, res) handler; gate on async init (DB + seeding).
export default async function handler(req: unknown, res: unknown) {
  const { app } = await ready;
  return (app as unknown as (r: unknown, s: unknown) => void)(req, res);
}
