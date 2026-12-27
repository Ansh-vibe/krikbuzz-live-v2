import type { Ball, ChatMessage, MatchState, Prediction, User } from './types.js';
import { AWAY_TEAM, HOME_TEAM } from './teams.js';

/**
 * Storage abstraction. Two implementations:
 *  - MemoryStore: zero-config demo mode (default when DATABASE_URL is absent).
 *    Data resets on restart — labelled honestly in README/health.
 *  - PrismaStore (src/prismaStore.ts): PostgreSQL persistence when
 *    DATABASE_URL is set. Loaded dynamically so demo mode never needs a
 *    generated Prisma client.
 * The match engine only talks to this interface, so both modes share every
 * contract behaviour (sequencing, settlement, moderation).
 */
export interface Store {
  readonly mode: 'memory' | 'postgres';
  init(): Promise<void>;
  getMatch(id: string): Promise<MatchState | null>;
  saveMatch(m: MatchState): Promise<void>;
  appendBall(b: Ball): Promise<void>;
  updateBallCommentary(matchId: string, seq: number, commentary: string, source: 'llm' | 'template'): Promise<void>;
  ballsSince(matchId: string, since: number, limit?: number): Promise<Ball[]>;
  ballsForCycle(matchId: string, cycle: number): Promise<Ball[]>;
  createUser(u: User): Promise<void>;
  userByEmail(email: string): Promise<User | null>;
  userById(id: string): Promise<User | null>;
  createPrediction(p: Prediction): Promise<void>;
  predictionsForMatch(matchId: string): Promise<Prediction[]>;
  predictionsForUser(matchId: string, userId: string): Promise<Prediction[]>;
  updatePrediction(p: Prediction): Promise<void>;
  addChat(m: ChatMessage): Promise<void>;
  recentChat(matchId: string, limit?: number): Promise<ChatMessage[]>;
}

export function freshMatch(): MatchState {
  return {
    id: 'demo',
    name: 'Krikbuzz Demo T20 — simulated match',
    homeTeam: HOME_TEAM,
    awayTeam: AWAY_TEAM,
    status: 'live',
    cycle: 1,
    innings: 1,
    target: null,
    lastSeq: 0,
  };
}

export class MemoryStore implements Store {
  readonly mode = 'memory' as const;
  private match: MatchState = freshMatch();
  private balls: Ball[] = [];
  private users = new Map<string, User>();
  private predictions: Prediction[] = [];
  private chat: ChatMessage[] = [];

  async init(): Promise<void> { /* nothing to prepare */ }
  async getMatch(id: string) { return id === this.match.id ? { ...this.match } : null; }
  async saveMatch(m: MatchState) { this.match = { ...m }; }
  async appendBall(b: Ball) { this.balls.push(b); }
  async updateBallCommentary(matchId: string, seq: number, commentary: string, source: 'llm' | 'template') {
    const b = this.balls.find((x) => x.matchId === matchId && x.seq === seq);
    if (b) { b.commentary = commentary; b.commentarySource = source; }
  }
  async ballsSince(matchId: string, since: number, limit = 500) {
    return this.balls.filter((b) => b.matchId === matchId && b.seq > since).slice(0, limit);
  }
  async ballsForCycle(matchId: string, cycle: number) {
    return this.balls.filter((b) => b.matchId === matchId && b.cycle === cycle);
  }
  async createUser(u: User) { this.users.set(u.id, u); }
  async userByEmail(email: string) {
    return [...this.users.values()].find((u) => u.email === email.toLowerCase()) ?? null;
  }
  async userById(id: string) { return this.users.get(id) ?? null; }
  async createPrediction(p: Prediction) { this.predictions.push(p); }
  async predictionsForMatch(matchId: string) { return this.predictions.filter((p) => p.matchId === matchId); }
  async predictionsForUser(matchId: string, userId: string) {
    return this.predictions.filter((p) => p.matchId === matchId && p.userId === userId);
  }
  async updatePrediction(p: Prediction) {
    const i = this.predictions.findIndex((x) => x.id === p.id);
    if (i >= 0) this.predictions[i] = { ...p };
  }
  async addChat(m: ChatMessage) { this.chat.push(m); }
  async recentChat(matchId: string, limit = 100) {
    return this.chat.filter((m) => m.matchId === matchId).slice(-limit);
  }
}
