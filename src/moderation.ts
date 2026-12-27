/**
 * Chat moderation: a lexicon layer that always runs (no keys needed).
 * Abusive messages are rejected with HTTP 422 before they are stored or
 * broadcast — moderation is a write-path gate, not a display filter.
 */
const BLOCKED = [
  'fuck', 'shit', 'bitch', 'bastard', 'asshole', 'dickhead', 'motherfucker',
  'chutiya', 'madarchod', 'behenchod', 'bhosdike', 'randi', 'harami', 'kutta',
  'kill yourself', 'kys', 'hate you', 'idiot', 'stupid', 'loser', 'moron',
];

export function moderate(text: string): { ok: boolean; reason?: string } {
  const normalized = ` ${text.toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ')} `;
  for (const word of BLOCKED) {
    if (normalized.includes(` ${word} `) || normalized.includes(` ${word}s `)) {
      return { ok: false, reason: 'Message blocked by moderation. Please keep the fan zone respectful.' };
    }
  }
  if (/(.)\1{9,}/.test(text)) return { ok: false, reason: 'Message looks like spam. Please rephrase.' };
  return { ok: true };
}

/** Sliding-window rate limiter: max N actions per window per key. */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  constructor(private max = 5, private windowMs = 10_000) {}
  allow(key: string, now = Date.now()): boolean {
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (list.length >= this.max) { this.hits.set(key, list); return false; }
    list.push(now);
    this.hits.set(key, list);
    return true;
  }
}
