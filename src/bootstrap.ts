import { MemoryStore, type Store } from './store.js';
import { MatchEngine } from './engine.js';
import { createApp, seedDemoUsers } from './app.js';

/**
 * Shared app construction for both modes:
 *  - persistent/self-host: src/server.ts adds HTTP listen + WebSocket hub
 *  - Vercel serverless: api/index.ts exports the Express app as-is
 * Storage: Prisma/Postgres when DATABASE_URL is set, else in-memory
 * (resets on cold start / per instance — documented in README).
 */
export async function buildApp(opts: { broadcast?: (p: unknown) => void; clientCount?: () => number } = {}) {
  let store: Store;
  if (process.env.DATABASE_URL) {
    const { PrismaStore } = await import('./prismaStore.js');
    store = new PrismaStore();
    await store.init();
  } else {
    store = new MemoryStore();
    await store.init();
  }
  await seedDemoUsers(store);
  const engine = new MatchEngine(store, 'demo');
  const app = createApp({ store, engine, broadcast: opts.broadcast, clientCount: opts.clientCount });
  return { app, store, engine };
}
