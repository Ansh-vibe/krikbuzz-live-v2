import type { Ball, Scoreboard } from './types.js';

/** Deterministic template line — always available, zero keys needed. */
export function templateCommentary(ball: Ball, sb: Scoreboard): string {
  const score = `${sb.battingTeam} ${sb.runs + ball.totalRuns}/${sb.wickets + (ball.isWicket ? 1 : 0)}`;
  if (ball.isWicket) return `WICKET! ${ball.bowler} strikes — ${ball.batter} is ${ball.wicketType}. ${score}.`;
  if (ball.batterRuns === 6) return `SIX! ${ball.batter} launches ${ball.bowler} into the stands. ${score}.`;
  if (ball.batterRuns === 4) return `FOUR! ${ball.batter} finds the boundary off ${ball.bowler}. ${score}.`;
  if (ball.extraType === 'wide') return `Wide from ${ball.bowler}, extra run added. ${score}.`;
  if (ball.extraType === 'no-ball') return `No-ball! ${ball.bowler} oversteps, free hit territory. ${score}.`;
  if (ball.extraType) return `${ball.extraType === 'bye' ? 'Bye' : 'Leg-bye'} taken, ${ball.totalRuns} run added. ${score}.`;
  if (ball.totalRuns === 0) return `Dot ball. ${ball.bowler} keeps ${ball.batter} quiet. ${score}.`;
  return `${ball.batter} works ${ball.bowler} away for ${ball.totalRuns}. ${score}.`;
}

/** Numbers an LLM line is allowed to mention: only facts from this ball/score. */
function allowedNumbers(ball: Ball, sb: Scoreboard): Set<string> {
  const nums = [ball.over, ball.ballInOver, ball.batterRuns, ball.totalRuns, ball.extraRuns,
    sb.runs, sb.wickets, sb.target ?? -1, ball.seq];
  return new Set(nums.map(String));
}

export function numbersGrounded(text: string, allowed: Set<string>): boolean {
  const found = text.match(/\d+(?:\.\d+)?/g) ?? [];
  return found.every((n) => allowed.has(n) || allowed.has(String(Math.round(Number(n)))));
}

async function callGroq(prompt: string): Promise<string | null> {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || 'openai/gpt-oss-20b',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 80, temperature: 0.7,
    }),
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return data.choices?.[0]?.message?.content?.trim() || null;
}

async function callGemini(prompt: string): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      signal: AbortSignal.timeout(4000),
    },
  );
  if (!res.ok) return null;
  const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
}

/**
 * Optional AI commentary: Groq -> Gemini -> (template already published).
 * Returns null when no key is configured or the line invents numbers.
 * Never throws into the ball feed.
 */
export async function llmCommentary(ball: Ball, sb: Scoreboard): Promise<string | null> {
  if (!process.env.GROQ_API_KEY && !process.env.GEMINI_API_KEY) return null;
  const prompt =
    `Write ONE short cricket commentary sentence (max 25 words) for this simulated demo ball. ` +
    `Facts only: over ${ball.over}, ${ball.bowler} to ${ball.batter}, ` +
    (ball.isWicket ? `wicket (${ball.wicketType})` : `${ball.totalRuns} run(s)${ball.extraType ? ` via ${ball.extraType}` : ''}`) +
    `, score ${sb.runs}/${sb.wickets}. Do not invent any other numbers, names or records.`;
  for (const call of [callGroq, callGemini]) {
    try {
      const line = await call(prompt);
      if (line && line.length <= 240 && numbersGrounded(line, allowedNumbers(ball, sb))) {
        return line.split('\n')[0].trim();
      }
    } catch { /* fall through to next provider / template */ }
  }
  return null;
}
