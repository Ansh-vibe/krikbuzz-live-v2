import type { Ball, Scoreboard } from './types.js';

/**
 * Grounded Ask the Match.
 * Facts are computed from stored balls first; the answer is assembled ONLY
 * from those facts. Questions the stored data cannot answer (future
 * results, other matches, records) get an honest refusal instead of a
 * hallucinated number. No LLM is required for correctness.
 */
export function answerQuestion(question: string, sb: Scoreboard, cycleBalls: Ball[]): string {
  const q = question.toLowerCase();
  const cur = cycleBalls.filter((b) => b.innings === sb.innings);
  const refusal =
    'I can only answer from the stored data of this demo match, and that information is not in it. ' +
    'Try asking about the score, run rate, wickets, top scorer, boundaries or the last over.';

  if (/\b(will win|going to win|predict|future|tomorrow|next match|world cup|champion|bet|odds)\b/.test(q)) {
    return 'I cannot predict future results — I only report what the stored ball-by-ball data of this demo match shows. ' +
      `Right now ${sb.battingTeam} are ${sb.runs}/${sb.wickets} after ${sb.overs} overs.`;
  }

  const batMap = new Map<string, number>();
  const bowlMap = new Map<string, number>();
  for (const b of cur) {
    batMap.set(b.batter, (batMap.get(b.batter) ?? 0) + b.batterRuns);
    if (b.isWicket) bowlMap.set(b.bowler, (bowlMap.get(b.bowler) ?? 0) + 1);
  }
  const topScorer = [...batMap.entries()].sort((a, b) => b[1] - a[1])[0];
  const topBowler = [...bowlMap.entries()].sort((a, b) => b[1] - a[1])[0];
  const fours = cur.filter((b) => b.batterRuns === 4).length;
  const sixes = cur.filter((b) => b.batterRuns === 6).length;

  if (/(top scorer|highest scorer|most runs|best batter)/.test(q)) {
    return topScorer
      ? `${topScorer[0]} is the top scorer this innings with ${topScorer[1]} runs. ${sb.battingTeam} are ${sb.runs}/${sb.wickets} after ${sb.overs} overs.`
      : 'No runs have been scored yet this innings.';
  }
  if (/(top bowler|most wickets|best bowler)/.test(q)) {
    return topBowler
      ? `${topBowler[0]} has the most wickets this innings with ${topBowler[1]}. ${sb.wickets} wicket(s) have fallen in total.`
      : 'No wickets have fallen yet this innings.';
  }
  if (/(required run rate|rrr|need|target|chase)/.test(q)) {
    return sb.target !== null
      ? `${sb.battingTeam} need ${Math.max(0, sb.target - sb.runs)} more runs to reach the target of ${sb.target}. ` +
        `The required run rate is ${sb.requiredRunRate ?? '—'} and the current run rate is ${sb.runRate}.`
      : `There is no target yet — this is innings ${sb.innings}. ${sb.battingTeam} are ${sb.runs}/${sb.wickets} at a run rate of ${sb.runRate}.`;
  }
  if (/(run rate|crr|scoring rate)/.test(q)) {
    return `The current run rate is ${sb.runRate} runs per over (${sb.runs} runs in ${sb.overs} overs).`;
  }
  if (/(wicket|fallen|out)/.test(q)) {
    return `${sb.wickets} wicket(s) have fallen. ${sb.battingTeam} are ${sb.runs}/${sb.wickets} after ${sb.overs} overs.`;
  }
  if (/(boundar|four|six)/.test(q)) {
    return `This innings has ${fours} fours and ${sixes} sixes so far, out of ${sb.runs} total runs.`;
  }
  if (/(last over|previous over|recent)/.test(q)) {
    const lastOverNum = Math.max(0, ...cur.map((b) => b.over));
    const balls = cur.filter((b) => b.over === lastOverNum);
    if (!balls.length) return 'No balls have been bowled yet this innings.';
    const runs = balls.reduce((s, b) => s + b.totalRuns, 0);
    const wkts = balls.filter((b) => b.isWicket).length;
    return `Over ${lastOverNum} produced ${runs} run(s)${wkts ? ` and ${wkts} wicket(s)` : ''}. ` +
      `The score is ${sb.runs}/${sb.wickets} after ${sb.overs} overs.`;
  }
  if (/(score|on top|winning|status|happening|summary|summar)/.test(q)) {
    const base = `${sb.battingTeam} are ${sb.runs}/${sb.wickets} after ${sb.overs} overs in innings ${sb.innings}, ` +
      `run rate ${sb.runRate}, against ${sb.bowlingTeam}.`;
    return sb.target !== null
      ? `${base} They need ${Math.max(0, sb.target - sb.runs)} more to reach ${sb.target}.`
      : base;
  }
  return refusal;
}
