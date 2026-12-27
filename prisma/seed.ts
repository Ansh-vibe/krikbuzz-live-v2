import { MemoryStore } from '../src/store.js';
import { seedDemoUsers } from '../src/app.js';
// Seeds demo users into PostgreSQL when DATABASE_URL is set, else memory (no-op demo).
const store = process.env.DATABASE_URL
  ? await (async () => { const { PrismaStore } = await import('../src/prismaStore.js'); const s = new PrismaStore(); await s.init(); return s; })()
  : new MemoryStore();
await seedDemoUsers(store);
console.log(`Seeded demo users (storage=${store.mode})`);
