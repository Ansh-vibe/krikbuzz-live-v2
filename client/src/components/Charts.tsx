import type { Ball, Scoreboard } from '../lib/types';
import { fmtRate } from '../lib/types';

/** Derived match analytics — every chart is computed from stored/demo balls. */
export function deriveInnings(balls: Ball[], sb: Scoreboard) {
  const cur = balls.filter((b) => b.innings === sb.innings);
  const batMap = new Map<string, { name: string; runs: number; balls: number; fours: number; sixes: number; out: boolean; dismissal: string }>();
  const bowlMap = new Map<string, { name: string; legal: number; runs: number; wickets: number; dots: number }>();
  const fow: { score: number; wicket: number; batter: string; over: string }[] = [];
  const partnerships: { runs: number; balls: number; wicket: number }[] = [];
  let running = 0; let pRuns = 0; let pBalls = 0;
  for (const b of cur) {
    running += b.totalRuns; pRuns += b.totalRuns; if (b.isLegal) pBalls += 1;
    const bat = batMap.get(b.batter) ?? { name: b.batter, runs: 0, balls: 0, fours: 0, sixes: 0, out: false, dismissal: '' };
    bat.runs += b.batterRuns;
    if (b.extraType !== 'wide') bat.balls += 1;
    if (b.batterRuns === 4) bat.fours += 1;
    if (b.batterRuns === 6) bat.sixes += 1;
    if (b.isWicket) {
      bat.out = true; bat.dismissal = b.wicketType ?? 'out';
      fow.push({ score: running, wicket: fow.length + 1, batter: b.batter, over: `${b.over - 1}.${b.ballInOver}` });
      partnerships.push({ runs: pRuns, balls: pBalls, wicket: fow.length });
      pRuns = 0; pBalls = 0;
    }
    batMap.set(b.batter, bat);
    const bowl = bowlMap.get(b.bowler) ?? { name: b.bowler, legal: 0, runs: 0, wickets: 0, dots: 0 };
    if (b.isLegal) bowl.legal += 1;
    bowl.runs += b.totalRuns;
    if (b.isWicket) bowl.wickets += 1;
    if (b.totalRuns === 0 && b.isLegal) bowl.dots += 1;
    bowlMap.set(b.bowler, bowl);
  }
  if (pBalls > 0 || pRuns > 0) partnerships.push({ runs: pRuns, balls: pBalls, wicket: fow.length + 1 });
  const overRuns = new Map<number, number>();
  for (const b of cur) overRuns.set(b.over, (overRuns.get(b.over) ?? 0) + b.totalRuns);
  const oversList = [...overRuns.entries()].sort((a, b) => a[0] - b[0]).map(([over, runs]) => ({ over, runs }));
  let cum = 0;
  const worm = oversList.map((o) => { cum += o.runs; return { over: o.over, cum, rr: o.over ? cum / o.over : 0 }; });
  return {
    cur,
    batting: [...batMap.values()].sort((a, b) => b.runs - a.runs),
    bowling: [...bowlMap.values()].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs),
    fow, partnerships, oversList, worm,
    extras: cur.reduce((s, b) => s + b.extraRuns, 0),
    wides: cur.filter((b) => b.extraType === 'wide').length,
    noBalls: cur.filter((b) => b.extraType === 'no-ball').length,
    fours: cur.filter((b) => b.batterRuns === 4).length,
    sixes: cur.filter((b) => b.batterRuns === 6).length,
  };
}

/** Manhattan chart: runs per over. */
export function Manhattan({ oversList }: { oversList: { over: number; runs: number }[] }) {
  const max = Math.max(1, ...oversList.map((o) => o.runs));
  if (!oversList.length) return <p className="empty">No overs bowled yet this innings.</p>;
  return (
    <div className="flex items-end gap-2 h-52 overflow-x-auto pt-2 no-scrollbar" role="img"
      aria-label={`Runs per over: ${oversList.map((o) => `over ${o.over} scored ${o.runs}`).join(', ')}`}>
      {oversList.map((o) => (
        <div key={o.over} className="flex-1 min-w-8 grid justify-items-center gap-1.5 h-full" style={{ gridTemplateRows: 'auto 1fr auto' }}>
          <span className="font-bold text-sm">{o.runs}</span>
          <div className="w-full max-w-10 h-full flex items-end rounded-xl overflow-hidden" style={{ background: 'var(--bg-soft)' }}>
            <div className="w-full rounded-t-xl transition-all duration-700"
              style={{ height: `${Math.max(6, (o.runs / max) * 100)}%`, background: o.runs >= 15 ? 'var(--yellow)' : 'var(--green)' }} />
          </div>
          <span className="muted text-xs">{o.over}</span>
        </div>
      ))}
    </div>
  );
}

/** Run-rate worm: cumulative runs + run-rate line. */
export function Worm({ worm }: { worm: { over: number; cum: number; rr: number }[] }) {
  if (worm.length < 2) return <p className="empty">The worm appears after a couple of overs.</p>;
  const max = Math.max(1, ...worm.map((w) => w.cum));
  const pts = worm.map((w, i) => `${(i / Math.max(1, worm.length - 1)) * 300 + 10},${130 - (w.cum / max) * 115}`).join(' ');
  return (
    <svg className="w-full h-auto" viewBox="0 0 320 140" role="img"
      aria-label={`Cumulative score reached ${worm[worm.length - 1].cum} runs at ${fmtRate(worm[worm.length - 1].rr)} per over`}>
      <polyline fill="none" stroke="var(--green)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" points={pts} />
      {worm.map((w, i) => (
        <circle key={w.over} cx={(i / Math.max(1, worm.length - 1)) * 300 + 10}
          cy={130 - (w.cum / max) * 115} r="3.5" fill="var(--yellow)" stroke="var(--green)" strokeWidth="1.5" />
      ))}
    </svg>
  );
}

/**
 * Wagon-wheel style shot map. Shot direction is NOT in the demo ball
 * record, so boundary angles are a deterministic illustration derived from
 * seq — labelled as such. A licensed feed with shot data plugs in here.
 */
export function WagonWheel({ balls }: { balls: Ball[] }) {
  const shots = balls.filter((b) => b.batterRuns === 4 || b.batterRuns === 6);
  if (!shots.length) return <p className="empty">No boundaries yet this innings — the shot map fills in as they come.</p>;
  return (
    <div>
      <svg className="w-full max-w-sm mx-auto h-auto" viewBox="0 0 200 200" role="img"
        aria-label={`${shots.length} boundary shots plotted (illustrative directions)`}>
        <circle cx="100" cy="100" r="92" fill="var(--lime-soft)" stroke="var(--border)" />
        <circle cx="100" cy="100" r="58" fill="none" stroke="var(--border)" strokeDasharray="4 4" />
        <rect x="94" y="72" width="12" height="56" rx="3" fill="var(--yellow-soft)" stroke="var(--border)" />
        {shots.map((b) => {
          const angle = ((b.seq * 137.5) % 360) * (Math.PI / 180);
          const len = b.batterRuns === 6 ? 90 : 72;
          return (
            <line key={b.seq} x1="100" y1="100"
              x2={100 + Math.cos(angle) * len} y2={100 + Math.sin(angle) * len}
              stroke={b.batterRuns === 6 ? 'var(--amber)' : 'var(--green)'}
              strokeWidth={b.batterRuns === 6 ? 2.6 : 1.8} strokeLinecap="round" opacity="0.8" />
          );
        })}
        <circle cx="100" cy="100" r="4" fill="var(--navy)" />
      </svg>
      <p className="muted text-sm text-center mt-2">
        {shots.filter((b) => b.batterRuns === 4).length} fours · {shots.filter((b) => b.batterRuns === 6).length} sixes.
        Directions are illustrative (demo feed has no shot data).
      </p>
    </div>
  );
}

/** Simple transparent win-probability model estimate — labelled, not a claim. */
export function WinProbability({ sb }: { sb: Scoreboard }) {
  let pct: number; let label: string;
  if (sb.target !== null) {
    const need = Math.max(0, sb.target - sb.runs);
    const ballsLeft = Math.max(1, 120 - sb.legalBalls);
    const rrr = need / (ballsLeft / 6);
    const wktsLeft = 10 - sb.wickets;
    pct = Math.round(Math.min(97, Math.max(3, 100 / (1 + Math.exp((rrr - 8.2) * 0.55 - (wktsLeft - 5) * 0.18)))));
    label = `${sb.battingTeam} chase`;
  } else {
    const projected = sb.runs + sb.runRate * Math.max(0, (120 - sb.legalBalls) / 6);
    pct = Math.round(Math.min(92, Math.max(8, 50 + (projected - 165) * 0.55 - sb.wickets * 2.2)));
    label = `${sb.battingTeam} innings`;
  }
  return (
    <div>
      <div className="flex justify-between text-sm font-semibold mb-2">
        <span>{label}</span><span>{pct}%</span>
      </div>
      <div className="h-3.5 rounded-full overflow-hidden flex" style={{ background: 'var(--sky-soft)' }} role="img"
        aria-label={`Model estimate: ${label} ${pct} percent`}>
        <div className="h-full transition-all duration-700" style={{ width: `${pct}%`, background: 'linear-gradient(90deg, var(--green), var(--lime))' }} />
      </div>
      <p className="muted text-xs mt-2">Model estimate from run rate, wickets and balls left — not a prediction guarantee.</p>
    </div>
  );
}
