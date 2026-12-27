export type Bucket = '0-5' | '6-10' | '11+';

export interface Ball {
  seq: number; cycle: number; innings: number; over: number; ballInOver: number;
  isLegal: boolean; batter: string; bowler: string; batterRuns: number;
  extraRuns: number; extraType: string | null; totalRuns: number;
  isWicket: boolean; wicketType: string | null;
  commentary: string | null; commentarySource: string | null; createdAt: string;
}

export interface Scoreboard {
  cycle: number; innings: number; runs: number; wickets: number; legalBalls: number;
  overs: string; runRate: number; target: number | null; requiredRunRate: number | null;
  battingTeam: string; bowlingTeam: string; currentOver: number; thisOver: Ball[];
  predictionTarget: { innings: number; over: number } | null;
  innings1: { runs: number; wickets: number; overs: string } | null;
  lastBallAt: string | null;
}

export interface Snapshot {
  id: string; name: string; homeTeam: string; awayTeam: string; status: string;
  cycle: number; innings: number; target: number | null; lastSeq: number; isDemo: boolean;
  scoreboard: Scoreboard; recentBalls: Ball[];
}

export interface ChatMessage { id: string; text: string; createdAt: string; user: { name: string } }
export interface Prediction {
  id: string; cycle: number; innings: number; over: number; bucket: Bucket;
  awardedPoints: number | null; status: string;
}
export interface LeaderboardEntry {
  rank: number; userId: string; name: string; points: number; predictions: number; correct: number;
}
export interface User { id: string; email: string; name: string; role: string }

export async function api<T>(path: string, init?: RequestInit, token?: string | null): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, { ...init, headers: { ...headers, ...(init?.headers ?? {}) } });
  let body: unknown = null;
  try { body = await res.json(); } catch { /* non-JSON */ }
  if (!res.ok) {
    const msg = body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
      ? body.error : `Request failed (${res.status})`;
    const err = new Error(msg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return body as T;
}

export const fmtRate = (n: number | null | undefined) =>
  n === null || n === undefined || Number.isNaN(n) ? '—' : n.toFixed(2);

export function ballLabel(b: Ball): string {
  if (b.isWicket) return 'W';
  if (b.extraType === 'wide') return b.totalRuns > 1 ? `${b.totalRuns}wd` : 'wd';
  if (b.extraType === 'no-ball') return b.batterRuns > 0 ? `${b.batterRuns}nb` : 'nb';
  if (b.extraType === 'bye' || b.extraType === 'leg-bye') return `${b.totalRuns}${b.extraType === 'bye' ? 'b' : 'lb'}`;
  return b.totalRuns === 0 ? '•' : String(b.totalRuns);
}
export function ballClass(b: Ball): string {
  if (b.isWicket) return 'chip chip-wicket';
  if (b.batterRuns === 6) return 'chip chip-six';
  if (b.batterRuns === 4) return 'chip chip-four';
  if (b.extraType) return 'chip chip-extra';
  if (b.totalRuns === 0) return 'chip chip-dot';
  return 'chip';
}
export function ballSummary(b: Ball): string {
  if (b.isWicket) return b.wicketType ? `WICKET — ${b.wicketType}` : 'WICKET';
  if (b.batterRuns === 6) return 'SIX';
  if (b.batterRuns === 4) return 'FOUR';
  if (b.extraType) return `${b.extraType} · ${b.totalRuns} run${b.totalRuns === 1 ? '' : 's'}`;
  return b.totalRuns === 0 ? 'Dot ball' : `${b.totalRuns} run${b.totalRuns === 1 ? '' : 's'}`;
}
export const initials = (name: string) =>
  name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
