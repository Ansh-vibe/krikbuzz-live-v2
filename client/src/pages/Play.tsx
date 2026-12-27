import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calculator, Crown, ShieldCheck, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AskPanel, ChatPanel, LeaderboardPanel, PredictionPanel } from '../components/panels';
import { DemoBadge, PageHead, Polls } from '../components/ui';
import { DEMO_PLAYERS, teamById } from '../data/demo';
import type { DemoPlayer } from '../data/demo';
import { initials } from '../lib/types';

/* --------------------------------------------------------------- Fantasy */

const BUDGET = 100;
const ROLE_LIMITS: Record<string, [number, number]> = {
  'Wicket-keeper': [1, 4], Batter: [3, 6], 'All-rounder': [1, 4], Bowler: [3, 6],
};

export function Fantasy() {
  const { toast } = useApp();
  const [xi, setXi] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('kb_fantasy_xi') ?? '[]') as string[]; } catch { return []; }
  });
  const [captain, setCaptain] = useState<string | null>(() => localStorage.getItem('kb_fantasy_c'));
  const [vice, setVice] = useState<string | null>(() => localStorage.getItem('kb_fantasy_vc'));
  const [roleFilter, setRoleFilter] = useState('All');
  const [perf, setPerf] = useState<Record<string, { runs: number; wickets: number; catches: number }>>({});

  const picked = xi.map((id) => DEMO_PLAYERS.find((p) => p.id === id)).filter(Boolean) as DemoPlayer[];
  const spent = picked.reduce((s, p) => s + p.credits, 0);
  const roleCounts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const p of picked) c[p.role] = (c[p.role] ?? 0) + 1;
    return c;
  }, [picked]);
  const teamCounts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const p of picked) c[p.teamId] = (c[p.teamId] ?? 0) + 1;
    return c;
  }, [picked]);

  const persist = (next: string[], c = captain, v = vice) => {
    setXi(next); setCaptain(c); setVice(v);
    try {
      localStorage.setItem('kb_fantasy_xi', JSON.stringify(next));
      if (c) localStorage.setItem('kb_fantasy_c', c); else localStorage.removeItem('kb_fantasy_c');
      if (v) localStorage.setItem('kb_fantasy_vc', v); else localStorage.removeItem('kb_fantasy_vc');
    } catch { /* noop */ }
  };

  const toggle = (p: DemoPlayer) => {
    if (xi.includes(p.id)) {
      persist(xi.filter((x) => x !== p.id), captain === p.id ? null : captain, vice === p.id ? null : vice);
      return;
    }
    if (xi.length >= 11) { toast('XI is full — remove a player first'); return; }
    if (spent + p.credits > BUDGET) { toast(`Not enough credits: ${p.name} costs ${p.credits.toFixed(1)}, only ${(BUDGET - spent).toFixed(1)} left`); return; }
    if ((teamCounts[p.teamId] ?? 0) >= 7) { toast('Max 7 players from one demo team'); return; }
    const [, max] = ROLE_LIMITS[p.role];
    if ((roleCounts[p.role] ?? 0) >= max) { toast(`Max ${max} ${p.role}s in an XI`); return; }
    persist([...xi, p.id]);
  };

  const valid = xi.length === 11 && captain && vice && captain !== vice &&
    Object.entries(ROLE_LIMITS).every(([role, [min]]) => (roleCounts[role] ?? 0) >= min);

  const pointsFor = (p: DemoPlayer) => {
    const s = perf[p.id] ?? { runs: 0, wickets: 0, catches: 0 };
    let pts = s.runs + s.wickets * 25 + s.catches * 8 + (s.runs >= 50 ? 8 : 0) + (s.runs >= 100 ? 16 : 0);
    if (p.id === captain) pts *= 2;
    else if (p.id === vice) pts *= 1.5;
    return pts;
  };
  const totalPoints = picked.reduce((s, p) => s + pointsFor(p), 0);
  const pool = DEMO_PLAYERS.filter((p) => roleFilter === 'All' || p.role === roleFilter)
    .sort((a, b) => b.credits - a.credits);

  return (
    <>
      <PageHead eyebrow="Fantasy Centre" title="Build your Fantasy XI" demo
        sub="Pick 11 demo players within 100 credits, name a captain (2× points) and vice-captain (1.5×), then estimate points. Informational only — no gambling, no paid contests, no prizes." />
      <div className="card mb-6 flex gap-3 items-start" style={{ background: 'var(--yellow-soft)' }} role="note">
        <ShieldCheck className="flex-none mt-0.5" size={20} />
        <p className="leading-relaxed"><strong>Informational fantasy only.</strong> This is a team-builder and points
          calculator for learning the game. There are no entry fees, winnings or betting mechanics of any kind.</p>
      </div>

      <div className="grid lg:grid-cols-[1fr_1.1fr] gap-5 items-start">
        <section className="card lg:sticky lg:top-44" aria-label="Your XI">
          <div className="flex items-center justify-between gap-3 flex-wrap mb-1">
            <h2 className="text-xl font-semibold">Your XI · {xi.length}/11</h2>
            <span className="font-bold" style={{ color: spent > BUDGET ? 'var(--red)' : 'var(--green-dark)' }}>
              {spent.toFixed(1)} / {BUDGET} credits
            </span>
          </div>
          <div className="h-3 rounded-full overflow-hidden mb-4" style={{ background: 'var(--sky-soft)' }}>
            <div className="h-full transition-all" style={{ width: `${Math.min(100, spent)}%`, background: 'linear-gradient(90deg, var(--green), var(--lime))' }} />
          </div>
          <p className="muted text-sm mb-4">
            {Object.entries(ROLE_LIMITS).map(([role, [min, max]]) => `${role} ${roleCounts[role] ?? 0}/${min}–${max}`).join(' · ')}
          </p>
          {picked.length === 0 ? <p className="empty">No players picked yet. Tap + on the pool to start building.</p> : (
            <ul className="grid gap-2.5">
              {picked.map((p) => (
                <li key={p.id} className="flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 flex-wrap"
                  style={{ borderColor: 'var(--border)', background: 'var(--bg-soft)' }}>
                  <span className="avatar" aria-hidden="true">{initials(p.name)}</span>
                  <span className="flex-1 min-w-32">
                    <strong className="block text-sm">{p.name}</strong>
                    <span className="muted text-xs">{teamById(p.teamId)?.short} · {p.role} · {p.credits.toFixed(1)} cr</span>
                  </span>
                  <button type="button" aria-pressed={captain === p.id} title="Captain (2× points)"
                    className={captain === p.id ? 'btn btn-yellow !px-3 !py-1.5 text-sm' : 'btn btn-ghost !px-3 !py-1.5 text-sm'}
                    onClick={() => persist(xi, p.id, vice === p.id ? null : vice)}>
                    <Crown size={14} /> C
                  </button>
                  <button type="button" aria-pressed={vice === p.id} title="Vice-captain (1.5× points)"
                    className={vice === p.id ? 'btn btn-navy !px-3 !py-1.5 text-sm' : 'btn btn-ghost !px-3 !py-1.5 text-sm'}
                    onClick={() => persist(xi, captain === p.id ? null : captain, p.id)}>VC</button>
                  <button type="button" className="btn btn-ghost !px-3 !py-1.5" aria-label={`Remove ${p.name}`} onClick={() => toggle(p)}>
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className={valid ? 'msg msg-ok' : 'msg'} style={valid ? undefined : { background: 'var(--bg-soft)', color: 'var(--muted)' }} role="status">
            {valid ? 'Valid XI — captain and vice-captain set. Estimate points below.'
              : 'Pick 11 players meeting role minimums, then set captain (C) and vice-captain (VC).'}
          </p>
          {picked.length > 0 && (
            <button type="button" className="btn btn-ghost mt-3" onClick={() => { persist([], null, null); toast('Fantasy XI cleared'); }}>
              Clear XI
            </button>
          )}

          <h3 className="font-semibold text-lg mt-7 mb-2 flex items-center gap-2"><Calculator size={18} /> Points calculator</h3>
          <p className="muted text-sm mb-4">Enter a hypothetical performance: 1 pt/run, 25/wicket, 8/catch, +8 for a fifty, +16 for a hundred. Captain 2×, vice-captain 1.5×.</p>
          {picked.length === 0 ? <p className="empty">Pick players to calculate points.</p> : (
            <>
              <div className="grid gap-2.5">
                {picked.map((p) => {
                  const s = perf[p.id] ?? { runs: 0, wickets: 0, catches: 0 };
                  const set = (k: 'runs' | 'wickets' | 'catches', v: number) =>
                    setPerf((prev) => ({ ...prev, [p.id]: { ...s, [k]: Math.max(0, v || 0) } }));
                  return (
                    <div key={p.id} className="flex items-center gap-2 flex-wrap text-sm">
                      <span className="flex-1 min-w-28 font-medium truncate">{p.name}{p.id === captain ? ' (C)' : p.id === vice ? ' (VC)' : ''}</span>
                      {(['runs', 'wickets', 'catches'] as const).map((k) => (
                        <label key={k} className="flex items-center gap-1 muted text-xs">
                          {k === 'runs' ? 'Runs' : k === 'wickets' ? 'Wkts' : 'Ct'}
                          <input type="number" min={0} value={s[k]} aria-label={`${p.name} ${k}`}
                            className="input !py-1.5 !px-2.5 w-16 text-center"
                            onChange={(e) => set(k, Number(e.target.value))} />
                        </label>
                      ))}
                      <strong className="w-16 text-right">{pointsFor(p)} pts</strong>
                    </div>
                  );
                })}
              </div>
              <p className="text-xl font-bold mt-4">Team total: {totalPoints} points</p>
            </>
          )}
        </section>

        <section className="card" aria-label="Player pool">
          <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
            <h2 className="text-xl font-semibold">Player pool</h2><DemoBadge />
          </div>
          <div className="flex gap-2 flex-wrap mb-4" role="group" aria-label="Filter pool by role">
            {['All', 'Wicket-keeper', 'Batter', 'All-rounder', 'Bowler'].map((r) => (
              <button key={r} type="button" aria-pressed={roleFilter === r} onClick={() => setRoleFilter(r)}
                className={roleFilter === r ? 'filter-chip filter-on' : 'filter-chip'}>{r}</button>
            ))}
          </div>
          <ul className="grid gap-2">
            {pool.map((p) => {
              const inXi = xi.includes(p.id);
              return (
                <li key={p.id} className="flex items-center gap-3 rounded-2xl border px-3.5 py-2.5"
                  style={{ borderColor: 'var(--border)', background: inXi ? 'var(--lime-soft)' : 'var(--bg-soft)' }}>
                  <span className="avatar" aria-hidden="true">{initials(p.name)}</span>
                  <span className="flex-1 min-w-0">
                    <Link className="title-link block truncate text-sm" to={`/player/${p.id}`}>{p.name}</Link>
                    <span className="muted text-xs">{teamById(p.teamId)?.name} · {p.role}</span>
                  </span>
                  <strong className="text-sm">{p.credits.toFixed(1)} cr</strong>
                  <button type="button" aria-pressed={inXi} onClick={() => toggle(p)}
                    className={inXi ? 'btn btn-navy !px-3.5 !py-1.5 text-sm' : 'btn btn-primary !px-3.5 !py-1.5 text-sm'}>
                    {inXi ? 'Picked ✓' : '+ Pick'}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </>
  );
}

/* --------------------------------------------------- Fan zone / predict */

export function FanZone() {
  const { snapshot } = useApp();
  const sb = snapshot?.scoreboard;
  const [reactions, setReactions] = useState<Record<string, number>>(() => {
    try { return JSON.parse(localStorage.getItem('kb_reactions') ?? '{}') as Record<string, number>; } catch { return {}; }
  });
  const react = (emoji: string) => {
    const next = { ...reactions, [emoji]: (reactions[emoji] ?? 0) + 1 };
    setReactions(next);
    try { localStorage.setItem('kb_reactions', JSON.stringify(next)); } catch { /* noop */ }
  };
  return (
    <>
      <PageHead eyebrow="Fan Zone" title="The loudest room in cricket"
        sub="Realtime moderated chat, fan polls and reactions for the live demo match. Abuse is blocked before anything is published." />
      <div className="grid lg:grid-cols-2 gap-5 items-start">
        <div className="grid gap-5">
          <ChatPanel />
          <section className="card" aria-label="Reactions">
            <h2 className="text-xl font-semibold mb-3">Match reactions</h2>
            <div className="flex gap-2.5 flex-wrap">
              {['🔥', '👏', '😱', '🏏', '💚', '😂'].map((e) => (
                <button key={e} type="button" className="btn btn-ghost !text-lg" aria-label={`React ${e}`}
                  onClick={() => react(e)}>{e} {reactions[e] ?? 0}</button>
              ))}
            </div>
            <p className="muted text-xs mt-3">Your reaction counts are stored on this device.</p>
          </section>
        </div>
        <div className="grid gap-5">
          <Polls />
          {sb && snapshot && (
            <section className="card grid gap-3 justify-items-start" aria-label="Match snapshot">
              <h2 className="text-xl font-semibold">Right now</h2>
              <p className="text-xl font-bold">{sb.battingTeam} {sb.runs}/{sb.wickets}
                <span className="muted text-sm font-medium"> ({sb.overs} overs)</span></p>
              <Link className="btn btn-primary" to="/match/demo">Open match centre</Link>
            </section>
          )}
          <section className="card" aria-label="Chat rules">
            <h2 className="text-xl font-semibold mb-3">House rules</h2>
            <ul className="grid gap-2.5 muted leading-relaxed">
              <li><strong style={{ color: 'var(--text)' }}>Cheer loud, stay kind.</strong> Abuse and hate are blocked before publishing.</li>
              <li><strong style={{ color: 'var(--text)' }}>Five messages per ten seconds.</strong> The rate limit keeps the room readable.</li>
              <li><strong style={{ color: 'var(--text)' }}>One room, one match.</strong> Chat is scoped to this game and updates live for everyone.</li>
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}

export function Predictions() {
  const { user, myPredictions } = useApp();
  const myPoints = myPredictions.reduce((s, p) => s + (p.awardedPoints ?? 0), 0);
  return (
    <>
      <PageHead eyebrow="Predictions" title="Call the over, climb the board"
        sub="One pick per over, locked when the over starts. Exact bucket 10 points, neighbouring bucket 3 points — settled from the deterministic ball sequence." />
      <div className="grid lg:grid-cols-2 gap-5 items-start">
        <div className="grid gap-5">
          <PredictionPanel />
          {user && (
            <section className="card" aria-label="My predictions">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold">My predictions</h2>
                <span className="rounded-full px-3 py-1 text-sm font-bold text-white" style={{ background: 'var(--green)' }}>{myPoints} pts total</span>
              </div>
              {myPredictions.length === 0
                ? <p className="empty">No predictions yet. Call the next over and start climbing.</p>
                : (
                  <ul className="grid gap-2">
                    {[...myPredictions].reverse().slice(0, 12).map((p) => (
                      <li key={p.id} className="flex justify-between gap-3 flex-wrap rounded-2xl border px-4 py-2.5"
                        style={{ borderColor: 'var(--border)', background: 'var(--bg-soft)' }}>
                        <span>Innings {p.innings} · Over {p.over} · <strong>{p.bucket}</strong></span>
                        <span className="muted">{p.status}{p.awardedPoints !== null && <> · +{p.awardedPoints} pts</>}</span>
                      </li>
                    ))}
                  </ul>
                )}
            </section>
          )}
        </div>
        <div className="grid gap-5">
          <LeaderboardPanel />
          <section className="card" aria-label="How scoring works">
            <h2 className="text-xl font-semibold mb-3">How scoring works</h2>
            <ul className="grid gap-2.5 muted leading-relaxed">
              <li><strong style={{ color: 'var(--text)' }}>Pick before the over.</strong> Predictions close the moment the first ball is bowled.</li>
              <li><strong style={{ color: 'var(--text)' }}>Exact bucket, 10 points.</strong> Call 6–10 and land in it, full marks.</li>
              <li><strong style={{ color: 'var(--text)' }}>Next door, 3 points.</strong> One bucket away still pays.</li>
              <li><strong style={{ color: 'var(--text)' }}>One pick each.</strong> The server enforces one prediction per fan per over.</li>
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}

export function AskAI() {
  return (
    <>
      <PageHead eyebrow="Ask AI" title="Ask the Match anything"
        sub="Answers are calculated from stored balls first. If the data cannot answer, it says so — no invented numbers, ever." />
      <div className="grid lg:grid-cols-2 gap-5 items-start">
        <AskPanel />
        <div className="grid gap-5">
          <section className="card" aria-label="How grounding works">
            <h2 className="text-xl font-semibold mb-3">How grounding works</h2>
            <ol className="grid gap-2.5 muted leading-relaxed list-none">
              <li><strong style={{ color: 'var(--text)' }}>1. Facts first.</strong> Score, wickets, rates and top scorers are computed from the ball sequence.</li>
              <li><strong style={{ color: 'var(--text)' }}>2. Answer from facts only.</strong> The reply is assembled from those computed values.</li>
              <li><strong style={{ color: 'var(--text)' }}>3. Honest refusals.</strong> Future results and off-match questions are declined, not guessed.</li>
            </ol>
          </section>
          <section className="card grid gap-3 justify-items-start" style={{ background: 'var(--sky-soft)' }}>
            <h2 className="text-xl font-semibold">Try the refusal</h2>
            <p className="muted">Ask “Who will win the next World Cup?” in the panel — it should refuse and report the current score instead. That is the point.</p>
            <Link className="btn btn-navy" to="/match/demo">Back to the match</Link>
          </section>
        </div>
      </div>
    </>
  );
}
