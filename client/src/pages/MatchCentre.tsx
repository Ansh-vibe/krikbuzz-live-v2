import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { AskPanel, ChatPanel, FeedList, LeaderboardPanel, PredictionPanel, ScoreCard } from '../components/panels';
import { Manhattan, WagonWheel, WinProbability, Worm, deriveInnings } from '../components/Charts';
import { DemoBadge, EmptyState, PageHead, ShareButton } from '../components/ui';
import { DEMO_FIXTURES, teamById } from '../data/demo';
import { PHOTOS } from '../data/photos';
import { ballClass, ballLabel, fmtRate } from '../lib/types';

export function LiveScores() {
  const { snapshot } = useApp();
  const [filter, setFilter] = useState<'all' | 'live' | 'upcoming' | 'completed'>('all');
  const sb = snapshot?.scoreboard;
  const showLive = filter === 'all' || filter === 'live';
  const fixtures = DEMO_FIXTURES.filter((f) => filter === 'all' || f.status === filter);
  return (
    <>
      <PageHead eyebrow="Live Scores" title="Scores, as they happen"
        sub="The demo match is genuinely live — a new ball every 2.5 seconds, identical for every visitor. Upcoming and completed cards are labelled demo fixtures." />
      <div className="flex gap-2 flex-wrap mb-6" role="group" aria-label="Filter matches">
        {(['all', 'live', 'upcoming', 'completed'] as const).map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
            className={filter === f ? 'filter-chip filter-on' : 'filter-chip'}>
            {f === 'all' ? 'All matches' : f === 'live' ? 'Live now' : f === 'upcoming' ? 'Upcoming' : 'Completed'}
          </button>
        ))}
      </div>
      <div className="grid gap-5">
        {showLive && snapshot && sb && (
          <section className="card grid gap-3 justify-items-start" style={{ borderTop: '3px solid var(--red)' }} aria-label="Live demo match">
            <span className="live-badge"><span className="live-dot" /> Live demo match</span>
            <h2 className="text-2xl font-semibold">{snapshot.homeTeam} vs {snapshot.awayTeam}</h2>
            <p className="score-xl text-4xl">{sb.battingTeam} {sb.runs}/{sb.wickets}
              <span className="muted text-sm font-medium"> ({sb.overs} overs · RR {fmtRate(sb.runRate)}{sb.target !== null && <> · Target {sb.target}</>})</span></p>
            <div className="flex gap-3 flex-wrap">
              <Link className="btn btn-primary" to="/match/demo">Match centre</Link>
              <Link className="btn btn-ghost" to="/predictions">Predict the over</Link>
            </div>
          </section>
        )}
        {filter === 'live' && !snapshot && (
          <EmptyState title="No live matches available" text="The demo match could not be loaded. Retry from the banner above." />
        )}
        <div className="grid md:grid-cols-2 gap-5">
          {fixtures.map((f) => (
            <article key={f.id} className="card grid gap-2 content-start">
              <p className="flex gap-2 items-center flex-wrap">
                <span className="chip-tag">{f.format} · {f.status}</span><DemoBadge />
              </p>
              <strong className="text-lg">{teamById(f.home)?.name} vs {teamById(f.away)?.name}</strong>
              <p className="muted text-sm">{f.series} · {f.venue}<br />{f.when}</p>
              {f.result && <p><strong>{f.result}</strong><br /><span className="muted text-sm">{f.scoreLine}</span></p>}
              <Link className="font-semibold no-underline text-sm" to={f.status === 'upcoming' ? '/schedule' : '/results'}>
                {f.status === 'upcoming' ? 'View in schedule →' : 'View in results →'}
              </Link>
            </article>
          ))}
        </div>
        {fixtures.length === 0 && filter !== 'live' && (
          <EmptyState title="Nothing here" text="No demo fixtures match that filter." />
        )}
      </div>
    </>
  );
}

const TABS = ['Summary', 'Commentary', 'Scorecard', 'Squads', 'Match Facts'] as const;

export default function MatchCentre() {
  const { snapshot, balls, lastUpdated, transport } = useApp();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Summary');
  const [commentFilter, setCommentFilter] = useState<'all' | 'wickets' | 'boundaries'>('all');
  const sb = snapshot?.scoreboard;
  const derived = useMemo(() => (sb ? deriveInnings(balls, sb) : null), [balls, sb]);
  const feed = useMemo(() => [...balls].sort((a, b) => b.seq - a.seq), [balls]);
  if (!snapshot || !sb || !derived) return null;
  const last6 = feed.slice(0, 6).reverse();

  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      {/* Sticky live score header */}
      <div className="sticky top-[104px] lg:top-[146px] z-30 px-5 py-3.5 flex items-center gap-3 flex-wrap shadow-xl"
        style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 10 }} aria-label="Sticky live score">
        <span className="live-badge"><span className="live-dot" /> Live</span>
        <strong>{sb.battingTeam}</strong>
        <span className="score-xl text-3xl" style={{ color: 'var(--lime)' }}>{sb.runs}/{sb.wickets}</span>
        <span className="opacity-80 text-sm">({sb.overs} ov) · RR {fmtRate(sb.runRate)}{sb.target !== null && <> · Need {Math.max(0, sb.target - sb.runs)} off {Math.max(0, 120 - sb.legalBalls)}</>}</span>
        <span className="ml-auto hidden sm:flex items-center gap-1.5" aria-label="Last 6 balls">
          {last6.map((b) => <span key={b.seq} className={ballClass(b)} title={`Over ${b.over}.${b.ballInOver}`}>{ballLabel(b)}</span>)}
        </span>
      </div>

      <div className="relative overflow-hidden" style={{ borderRadius: 12 }}>
        <img src={PHOTOS.stadiumNight} alt="Cricket stadium under floodlights" className="photo absolute inset-0" />
        <div className="photo-shade" />
        <div className="relative p-6 md:p-9 flex items-end justify-between gap-4 flex-wrap" style={{ color: '#f5f7fa', minHeight: 300 }}>
          <div>
            <p className="flex items-center gap-2.5 flex-wrap">
              <span className="live-badge"><span className="live-dot" /> Live</span>
              <span className="text-[11px] font-extrabold uppercase tracking-[.18em]" style={{ color: '#b7f34a' }}>Match centre · Simulated demo</span>
              <DemoBadge text="Demo match" />
            </p>
            <h1 className="display text-4xl md:text-6xl font-bold leading-[1.02] mt-3">{snapshot.homeTeam}<br />vs {snapshot.awayTeam}</h1>
            <p className="score-xl text-5xl md:text-6xl mt-4">{sb.runs}/{sb.wickets}
              <span className="block sm:inline text-lg font-medium sm:ml-3 mt-1 sm:mt-0" style={{ color: '#cbd5e1' }}>({sb.overs} overs) · {sb.battingTeam} batting</span></p>
            <p className="mt-3 text-sm font-medium" style={{ color: '#94a3b8' }}>
              {transport === 'websocket' ? 'Streaming over WebSocket' : transport === 'polling' ? 'Updating by polling (serverless mode)' : 'Connecting…'}
              {lastUpdated && <> · last updated {lastUpdated.toLocaleTimeString()}</>} · ball #{snapshot.lastSeq}
            </p>
          </div>
          <ShareButton label="Match" />
        </div>
      </div>

      <div className="flex gap-6 overflow-x-auto no-scrollbar border-b" style={{ borderColor: 'var(--border)' }} role="tablist" aria-label="Match centre tabs">
        {TABS.map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className="whitespace-nowrap text-sm font-semibold uppercase tracking-wide py-3 border-b-2 -mb-px bg-transparent cursor-pointer"
            style={tab === t
              ? { color: 'var(--text)', borderColor: 'var(--lime)' }
              : { color: 'var(--muted)', borderColor: 'transparent' }}>{t}</button>
        ))}
      </div>

      {tab === 'Summary' && (
        <div className="grid lg:grid-cols-[1.15fr_1fr] gap-5 items-start">
          <div className="grid gap-5">
            <ScoreCard />
            <section className="card" aria-label="Win probability">
              <h2 className="text-xl font-semibold mb-4">Win probability</h2>
              <WinProbability sb={sb} />
            </section>
            <section className="card" aria-label="Latest balls">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold">Latest balls</h2>
                <button type="button" className="title-link" onClick={() => setTab('Commentary')}>Full commentary →</button>
              </div>
              <FeedList items={feed.slice(0, 8)} />
            </section>
            <section className="card" aria-label="Manhattan chart">
              <h2 className="text-xl font-semibold mb-1">Manhattan — runs per over</h2>
              <p className="muted text-sm mb-3">Innings {sb.innings}, from stored balls. Yellow = 15+ run over.</p>
              <Manhattan oversList={derived.oversList} />
            </section>
            <div className="grid md:grid-cols-2 gap-5 items-start">
              <section className="card" aria-label="Run-rate worm">
                <h2 className="text-xl font-semibold mb-3">Scoring worm</h2>
                <Worm worm={derived.worm} />
              </section>
              <section className="card" aria-label="Wagon wheel">
                <h2 className="text-xl font-semibold mb-3">Wagon wheel</h2>
                <WagonWheel balls={derived.cur} />
              </section>
            </div>
          </div>
          <div className="grid gap-5">
            <PredictionPanel />
            <LeaderboardPanel limit={5} />
            <AskPanel />
          </div>
        </div>
      )}

      {tab === 'Commentary' && (
        <section className="card" aria-label="Ball-by-ball commentary">
          <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
            <h2 className="text-xl font-semibold">{feed.length} balls this cycle</h2>
            <div className="flex gap-2 flex-wrap" role="group" aria-label="Filter commentary">
              {(['all', 'wickets', 'boundaries'] as const).map((f) => (
                <button key={f} type="button" aria-pressed={commentFilter === f} onClick={() => setCommentFilter(f)}
                  className={commentFilter === f ? 'filter-chip filter-on' : 'filter-chip'}>
                  {f === 'all' ? 'All balls' : f === 'wickets' ? 'Wickets' : 'Boundaries'}
                </button>
              ))}
            </div>
          </div>
          <p className="muted text-sm mb-4">AI lines are labelled. When no model key is configured, the deterministic match-desk template writes the line — the feed never waits.</p>
          <FeedList items={feed.filter((b) => commentFilter === 'all' ? true : commentFilter === 'wickets' ? b.isWicket : b.batterRuns === 4 || b.batterRuns === 6)} />
        </section>
      )}

      {tab === 'Scorecard' && (
        <div className="grid gap-5">
          <ScoreCard compact />
          <section className="card" aria-label="Batting card">
            <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
              <h2 className="text-xl font-semibold">Batting — {sb.battingTeam}</h2>
              <span className="muted text-sm">Extras {derived.extras} ({derived.wides} wides, {derived.noBalls} no-balls)</span>
            </div>
            {derived.batting.length === 0 ? <p className="empty">No batters yet this innings.</p> : (
              <div className="table-wrap"><table className="data-table">
                <thead><tr><th>Batter</th><th>Runs</th><th>Balls</th><th>4s</th><th>6s</th><th>Strike rate</th></tr></thead>
                <tbody>
                  {derived.batting.map((b) => (
                    <tr key={b.name}>
                      <td><strong>{b.name}</strong>{b.out
                        ? <span className="muted"> · {b.dismissal}</span>
                        : <span className="font-semibold" style={{ color: 'var(--green)' }}> · not out</span>}</td>
                      <td>{b.runs}</td><td>{b.balls}</td><td>{b.fours}</td><td>{b.sixes}</td>
                      <td>{b.balls ? ((b.runs / b.balls) * 100).toFixed(1) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            )}
            <p className="mt-4">Total <strong>{sb.runs}/{sb.wickets}</strong> in {sb.overs} overs · run rate {fmtRate(sb.runRate)}</p>
          </section>
          <div className="grid md:grid-cols-2 gap-5 items-start">
            <section className="card" aria-label="Bowling figures">
              <h2 className="text-xl font-semibold mb-4">Bowling — {sb.bowlingTeam}</h2>
              {derived.bowling.length === 0 ? <p className="empty">No bowling figures yet.</p> : (
                <div className="table-wrap"><table className="data-table">
                  <thead><tr><th>Bowler</th><th>Overs</th><th>Runs</th><th>Wkts</th><th>Econ</th></tr></thead>
                  <tbody>
                    {derived.bowling.map((b) => (
                      <tr key={b.name}><td><strong>{b.name}</strong></td>
                        <td>{Math.floor(b.legal / 6)}.{b.legal % 6}</td><td>{b.runs}</td><td>{b.wickets}</td>
                        <td>{b.legal ? (b.runs / (b.legal / 6)).toFixed(2) : '—'}</td></tr>
                    ))}
                  </tbody>
                </table></div>
              )}
            </section>
            <div className="grid gap-5">
              <section className="card" aria-label="Fall of wickets">
                <h2 className="text-xl font-semibold mb-4">Fall of wickets</h2>
                {derived.fow.length === 0 ? <p className="empty">No wickets down yet.</p> : (
                  <ol className="grid gap-2">
                    {derived.fow.map((f) => (
                      <li key={f.wicket} className="flex gap-3 flex-wrap rounded-2xl border px-4 py-2.5"
                        style={{ borderColor: 'var(--border)', background: 'var(--bg-soft)' }}>
                        <strong>{f.score}/{f.wicket}</strong><span>{f.batter}</span><span className="muted">over {f.over}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
              <section className="card" aria-label="Partnerships">
                <h2 className="text-xl font-semibold mb-4">Partnerships</h2>
                {derived.partnerships.length === 0 ? <p className="empty">No partnership data yet.</p> : (
                  <ul className="grid gap-2">
                    {derived.partnerships.map((p, i) => (
                      <li key={i} className="flex justify-between gap-3 rounded-2xl border px-4 py-2.5"
                        style={{ borderColor: 'var(--border)', background: 'var(--bg-soft)' }}>
                        <span>{i + 1}{i === 0 ? 'st' : i === 1 ? 'nd' : i === 2 ? 'rd' : 'th'} wicket</span>
                        <strong>{p.runs} runs <span className="muted font-medium">({p.balls} balls)</span></strong>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </div>
      )}

      {tab === 'Squads' && (
        <div className="grid md:grid-cols-2 gap-5 items-start">
          {[
            { title: sb.battingTeam, rows: derived.batting.map((b) => ({ name: b.name, note: `${b.runs} runs · ${b.balls} balls${b.out ? ' · out' : ' · not out'}` })) },
            { title: sb.bowlingTeam, rows: derived.bowling.map((b) => ({ name: b.name, note: `${b.wickets} wkts · ${Math.floor(b.legal / 6)}.${b.legal % 6} overs` })) },
          ].map((side) => (
            <section key={side.title} className="card" aria-label={`${side.title} players in this innings`}>
              <h2 className="text-xl font-semibold mb-1">{side.title}</h2>
              <p className="muted text-sm mb-4">Players involved in innings {sb.innings} so far, from stored balls.</p>
              {side.rows.length === 0 ? <p className="empty">Nobody yet this innings.</p> : (
                <ul className="grid gap-2.5">
                  {side.rows.map((r) => (
                    <li key={r.name} className="flex justify-between gap-3 rounded-2xl border px-4 py-3"
                      style={{ borderColor: 'var(--border)', background: 'var(--bg-soft)' }}>
                      <strong>{r.name}</strong><span className="muted text-sm">{r.note}</span>
                    </li>
                  ))}
                </ul>
              )}
              <Link className="btn btn-ghost mt-4" to="/teams">Full demo squads</Link>
            </section>
          ))}
        </div>
      )}

      {tab === 'Match Facts' && (
        <div className="grid md:grid-cols-2 gap-5 items-start">
          <section className="card" aria-label="Match information">
            <h2 className="text-xl font-semibold mb-4">Match information</h2>
            <dl className="grid gap-3">
              {[
                ['Match', `${snapshot.homeTeam} vs ${snapshot.awayTeam}`],
                ['Series', 'Krikbuzz Demo T20 League (simulated)'],
                ['Format', 'T20 · 20 overs a side · loops forever'],
                ['Venue', 'Demo stadium (simulated)'],
                ['Cycle', `#${snapshot.cycle} · innings ${sb.innings}`],
                ['Ball sequence', `#${snapshot.lastSeq} · one ball every 2.5s from a fixed epoch`],
                ['Transport', transport === 'websocket' ? 'WebSocket with reconnect replay' : 'Polling balls?since (serverless mode)'],
                ['Data honesty', 'Simulated demo data — not a real match feed'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b pb-2.5" style={{ borderColor: 'var(--border)' }}>
                  <dt className="muted font-medium">{k}</dt><dd className="font-semibold text-right">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
          <div className="grid gap-5">
            <section className="card" aria-label="Innings numbers">
              <h2 className="text-xl font-semibold mb-4">Innings in numbers</h2>
              <div className="grid grid-cols-2 gap-3">
                {[
                  ['Run rate', fmtRate(sb.runRate)],
                  ['Boundaries', `${derived.fours} fours · ${derived.sixes} sixes`],
                  ['Extras', String(derived.extras)],
                  ['Wickets', String(sb.wickets)],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-2xl border p-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-soft)' }}>
                    <p className="muted text-sm">{k}</p><strong className="text-xl">{v}</strong>
                  </div>
                ))}
              </div>
            </section>
            <ChatPanel />
          </div>
        </div>
      )}
    </div>
  );
}
