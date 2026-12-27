import type { Store } from './store.js';
import { freshMatch } from './store.js';
import type { Ball, ChatMessage, MatchState, Prediction, User } from './types.js';

/**
 * PostgreSQL implementation of Store via Prisma. Only loaded (dynamic
 * import) when DATABASE_URL is set, so demo/memory mode never requires a
 * generated Prisma client. Run `npm run db:generate && npm run db:deploy`
 * before starting with DATABASE_URL.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
export class PrismaStore implements Store {
  readonly mode = 'postgres' as const;
  private prisma: any;

  async init(): Promise<void> {
    // @ts-ignore - generated client; present after `prisma generate`
    const { PrismaClient } = await import('@prisma/client');
    this.prisma = new PrismaClient();
    const existing = await this.prisma.match.findUnique({ where: { id: 'demo' } });
    if (!existing) {
      const { status: _s, ...data } = freshMatch();
      await this.prisma.match.create({ data });
    }
  }

  async getMatch(id: string): Promise<MatchState | null> {
    const m = await this.prisma.match.findUnique({ where: { id } });
    return m ? { ...m, status: 'live' as const } : null;
  }
  async saveMatch(m: MatchState): Promise<void> {
    const { status: _s, ...data } = m;
    await this.prisma.match.upsert({ where: { id: m.id }, create: data, update: data });
  }
  async appendBall(b: Ball): Promise<void> {
    const { createdAt, ...data } = b;
    await this.prisma.ball.create({ data: { ...data, createdAt: new Date(createdAt) } });
  }
  async updateBallCommentary(matchId: string, seq: number, commentary: string, source: 'llm' | 'template') {
    await this.prisma.ball.updateMany({ where: { matchId, seq }, data: { commentary, commentarySource: source } });
  }
  private ballRow = (r: any): Ball => ({ ...r, createdAt: new Date(r.createdAt).toISOString() });
  async ballsSince(matchId: string, since: number, limit = 500): Promise<Ball[]> {
    const rows = await this.prisma.ball.findMany({
      where: { matchId, seq: { gt: since } }, orderBy: { seq: 'asc' }, take: limit,
    });
    return rows.map(this.ballRow);
  }
  async ballsForCycle(matchId: string, cycle: number): Promise<Ball[]> {
    const rows = await this.prisma.ball.findMany({
      where: { matchId, cycle }, orderBy: { seq: 'asc' },
    });
    return rows.map(this.ballRow);
  }
  async createUser(u: User): Promise<void> {
    const { createdAt, ...data } = u;
    await this.prisma.user.create({ data: { ...data, createdAt: new Date(createdAt) } });
  }
  private userRow = (r: any): User | null => (r ? { ...r, createdAt: new Date(r.createdAt).toISOString() } : null);
  async userByEmail(email: string) {
    return this.userRow(await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } }));
  }
  async userById(id: string) {
    return this.userRow(await this.prisma.user.findUnique({ where: { id } }));
  }
  async createPrediction(p: Prediction): Promise<void> {
    const { createdAt, ...data } = p;
    await this.prisma.prediction.create({ data: { ...data, createdAt: new Date(createdAt) } });
  }
  private predRow = (r: any): Prediction => ({ ...r, createdAt: new Date(r.createdAt).toISOString() });
  async predictionsForMatch(matchId: string) {
    return (await this.prisma.prediction.findMany({ where: { matchId } })).map(this.predRow);
  }
  async predictionsForUser(matchId: string, userId: string) {
    return (await this.prisma.prediction.findMany({ where: { matchId, userId } })).map(this.predRow);
  }
  async updatePrediction(p: Prediction): Promise<void> {
    await this.prisma.prediction.update({
      where: { id: p.id },
      data: { status: p.status, awardedPoints: p.awardedPoints },
    });
  }
  async addChat(m: ChatMessage): Promise<void> {
    const { createdAt, ...data } = m;
    await this.prisma.chatMessage.create({ data: { ...data, createdAt: new Date(createdAt) } });
  }
  async recentChat(matchId: string, limit = 100): Promise<ChatMessage[]> {
    const rows = await this.prisma.chatMessage.findMany({
      where: { matchId }, orderBy: { createdAt: 'desc' }, take: limit,
    });
    return rows.reverse().map((r: any) => ({ ...r, createdAt: new Date(r.createdAt).toISOString() }));
  }
}
