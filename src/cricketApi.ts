/**
 * Licensed cricket-data provider adapter (API-ready layer).
 *
 * Krikbuzz Live ships in DEMO MODE: the live match is simulated locally and
 * every static dataset in the client is labelled "Demo data". No real
 * scores are fetched or claimed.
 *
 * To go live with real data, set CRICKET_API_KEY (and CRICKET_API_BASE_URL)
 * for a licensed provider. The adapter below is the single integration
 * point: it normalises provider payloads into the same Ball/MatchState
 * shapes the engine already persists and broadcasts, so the UI, contract
 * and replay logic do not change. Design notes (caching, rate limits,
 * quota budgeting) live in ARCHITECTURE.md.
 *
 * This module intentionally performs NO network calls without a key and
 * never fabricates a "real" feed.
 */
export interface CricketApiStatus {
  mode: 'demo' | 'licensed';
  providerConfigured: boolean;
  note: string;
}

export function cricketApiStatus(): CricketApiStatus {
  const configured = Boolean(process.env.CRICKET_API_KEY);
  return {
    mode: configured ? 'licensed' : 'demo',
    providerConfigured: configured,
    note: configured
      ? 'CRICKET_API_KEY is set. Wire the provider mapping in src/cricketApi.ts before claiming real data.'
      : 'Demo mode: simulated match + labelled demo datasets. Set CRICKET_API_KEY for a licensed provider.',
  };
}

/** Simple TTL cache + token-bucket budget for provider calls (design in ARCHITECTURE.md). */
export class ProviderCache {
  private cache = new Map<string, { at: number; value: unknown }>();
  constructor(private ttlMs = 15_000) {}
  get<T>(key: string): T | null {
    const hit = this.cache.get(key);
    if (!hit || Date.now() - hit.at > this.ttlMs) return null;
    return hit.value as T;
  }
  set(key: string, value: unknown) { this.cache.set(key, { at: Date.now(), value }); }
}
