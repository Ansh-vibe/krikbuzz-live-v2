import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { DemoBadge, EmptyState, FixtureList, PageHead, TeamBadge } from '../components/ui';
import { DEMO_FIXTURES, DEMO_POINTS, DEMO_SERIES, DEMO_TEAMS, teamById, topScorers, topWicketTakers } from '../data/demo';
import { fmtRate, initials } from '../lib/types';

export function Schedule() {
  const { snapshot } = useApp();
  const [series, setSeries] = useState('All');
  const [team, setTeam] = useState('All');
  const [when, setWhen] = useState('All');
  const items = DEMO_FIXTURES.filter((f) => f.status === 'upcoming' &&
    (series === 'All' || f.series === series) &&
    (team === 'All' || f.home === team || f.away === team) &&
    (when === 'All' || f.when.toLowerCase().includes(when.toLowerCase())));
  const sb = snapshot?.scoreboard;
  return (
    <>
      <PageHead eyebrow="Schedule" title="Upcoming fixtures" demo
        sub="Illustrative demo schedule with working filters. The live demo match below is real and running now." />
      {snapshot && sb && (
        <section className="card grid gap-3 justify-items-start mb-6" style={{ background: 'var(--lime-soft)' }} aria-label="Live now">
          <span className="live-badge"><span className="live-dot" /> Live now</span>
          <h2 className="text-2xl font-semibold">{snapshot.homeTeam} vs {snapshot.awayTeam}</h2>
          <p className="text-lg font-bold">{sb.battingTeam} {sb.runs}/{sb.wickets}
            <span className="muted text-sm font-medium"> ({sb.overs} overs, innings {sb.innings}, RR {fmtRate(sb.runRate)})</span></p>
          <Link className="btn btn-primary" to="/match/demo">Watch this match</Link>
        </section>
      )}
      <div className="flex gap-3 flex-wrap mb-6">
        <select className="input" value={series} onChange={(e) => setSeries(e.target.value)} aria-label="Filter by tournament">
          <option value="All">All tournaments</option>
          {DEMO_SERIES.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
        </select>
        <select className="input" value={team} onChange={(e) => setTeam(e.target.value)} aria-label="Filter by team">
          <option value="All">All teams</option>
          {DEMO_TEAMS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <select className="input" value={when} onChange={(e) => setWhen(e.target.value)} aria-label="Filter by day">
          {['All', 'Today', 'Tomorrow', 'Weekend', 'Next'].map((w) => <option key={w} value={w}>{w === 'All' ? 'Any day' : w}</option>)}
        </select>
      </div>
      {items.length === 0
        ? <EmptyState title="No fixtures match" text="Try clearing a filter — the demo schedule is small by design."
            action={<button type="button" className="btn btn-primary" onClick={() => { setSeries('All'); setTeam('All'); setWhen('All'); }}>Clear filters</button>} />
        : <FixtureList title="Upcoming demo fixtures" items={items} empty="No upcoming fixtures." />}
    </>
  );
}

export function Results() {
  const [series, setSeries] = useState('All');
  const items = DEMO_FIXTURES.filter((f) => f.status === 'completed' && (series === 'All' || f.series === series));
  return (
    <>
      <PageHead eyebrow="Results" title="Recent results" demo
        sub="Completed demo fixtures with sample score lines. The current live cycle's result joins this list in a licensed-data deployment." />
      <div className="flex gap-2 flex-wrap mb-6" role="group" aria-label="Filter by series">
        {['All', ...DEMO_SERIES.map((s) => s.name)].map((s) => (
          <button key={s} type="button" aria-pressed={series === s} onClick={() => setSeries(s)}
            className={series === s ? 'filter-chip filter-on' : 'filter-chip'}>{s}</button>
        ))}
      </div>
      {items.length === 0
        ? <EmptyState title="No results in this series yet" text="Demo results exist for the T20 League and ODI Cup." />
        : <FixtureList title="Completed demo matches" items={items} empty="No completed matches." />}
    </>
  );
}

export function PointsTable({ compact = false }: { compact?: boolean }) {
  const rows = compact ? DEMO_POINTS.slice(0, 6) : DEMO_POINTS;
  return (
    <section className="card" aria-label="Points table">
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <h2 className="text-xl font-semibold">Krikbuzz Demo T20 League standings</h2><DemoBadge />
      </div>
      <div className="table-wrap"><table className="data-table">
        <thead><tr><th>#</th><th>Team</th><th>Played</th><th>Won</th><th>Lost</th><th>Points</th><th>NRR</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.team.id} style={i < 4 ? { background: 'var(--lime-soft)' } : undefined}>
              <td><strong>{i + 1}</strong></td>
              <td>
                <span className="inline-flex items-center gap-2.5">
                  <TeamBadge teamId={r.team.id} size={32} />
                  <Link className="title-link" to={`/team/${r.team.id}`}>{r.team.name}</Link>
                </span>
              </td>
              <td>{r.played}</td><td>{r.won}</td><td>{r.lost}</td>
              <td><strong>{r.points}</strong></td>
              <td>{r.nrr > 0 ? '+' : ''}{r.nrr.toFixed(3)}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
      <p className="muted text-sm mt-3">Top four (highlighted) would qualify for demo playoffs. Illustrative table — your prediction points are the real ones.</p>
    </section>
  );
}

export function PointsPage() {
  const { snapshot } = useApp();
  const sb = snapshot?.scoreboard;
  return (
    <>
      <PageHead eyebrow="Points Table" title="League standings" demo
        sub="Illustrative demo standings with net run rate. Qualification scenarios update from real results once a licensed feed is connected." />
      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-5 items-start">
        <PointsTable />
        <div className="grid gap-5">
          <section className="card" aria-label="Net run rate explainer">
            <h2 className="text-xl font-semibold mb-3">What is net run rate?</h2>
            <p className="muted">Net run rate compares how fast a team scores with how fast it concedes across the season.
              Score quicker than your opponents and it stays positive; it breaks ties when teams finish level on points.</p>
            {sb && <p className="muted mt-3">In the live demo innings the run rate is <strong>{fmtRate(sb.runRate)}</strong> after {sb.overs} overs.</p>}
          </section>
          <section className="card grid gap-3 justify-items-start" style={{ background: 'var(--yellow-soft)' }}>
            <h2 className="text-xl font-semibold">Your points are real</h2>
            <p className="muted">Predict each over's runs bucket and climb the live leaderboard — those points are computed from actual stored predictions.</p>
            <Link className="btn btn-navy" to="/predictions">Earn prediction points</Link>
          </section>
        </div>
      </div>
    </>
  );
}

export function SeriesList() {
  return (
    <>
      <PageHead eyebrow="Series" title="Tournaments & series" demo
        sub="Demo tournaments with fixtures, points tables and top performers. Structure is production-shaped; data is labelled sample content." />
      <div className="grid md:grid-cols-3 gap-5">
        {DEMO_SERIES.map((s) => (
          <Link key={s.id} to={`/series/${s.id}`} className="card no-underline grid gap-2 content-start hover:-translate-y-1 transition-transform" style={{ color: 'var(--text)' }}>
            <span className="chip-tag justify-self-start">{s.format}</span>
            <strong className="text-xl">{s.name}</strong>
            <span className="muted text-sm">{s.teams.length} demo teams · {s.window}</span>
            <span className="flex gap-1.5 flex-wrap mt-1">
              {s.teams.slice(0, 8).map((id) => <TeamBadge key={id} teamId={id} size={30} />)}
            </span>
            <span className="font-semibold text-sm mt-1" style={{ color: 'var(--green)' }}>Overview, schedule & points →</span>
          </Link>
        ))}
      </div>
    </>
  );
}

export function SeriesDetail() {
  const { id } = useParams();
  const series = DEMO_SERIES.find((s) => s.id === id);
  const [tab, setTab] = useState<'Overview' | 'Schedule' | 'Points' | 'Top performers'>('Overview');
  if (!series) return <EmptyState title="Series not found" text="That demo series does not exist."
    action={<Link className="btn btn-primary" to="/series">All series</Link>} />;
  const fixtures = DEMO_FIXTURES.filter((f) => f.series === series.name);
  return (
    <div className="grid gap-6">
      <div>
        <p className="eyebrow">{series.format} series <DemoBadge /></p>
        <h1 className="text-3xl md:text-4xl font-bold mt-2">{series.name}</h1>
        <p className="muted mt-1">{series.teams.length} demo teams · {series.window}</p>
        <div className="flex gap-1.5 flex-wrap mt-4">
          {series.teams.map((tid) => (
            <Link key={tid} to={`/team/${tid}`} aria-label={teamById(tid)?.name}><TeamBadge teamId={tid} size={38} /></Link>
          ))}
        </div>
      </div>
      <div className="flex gap-2 overflow-x-auto no-scrollbar" role="tablist" aria-label="Series tabs">
        {(['Overview', 'Schedule', 'Points', 'Top performers'] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={tab === t ? 'filter-chip filter-on' : 'filter-chip'}>{t}</button>
        ))}
      </div>
      {tab === 'Overview' && (
        <div className="grid md:grid-cols-2 gap-5 items-start">
          <section className="card grid gap-3 content-start">
            <h2 className="text-xl font-semibold">About this series</h2>
            <p className="muted">A fictional {series.format} tournament demonstrating the series template:
              overview, schedule, points table with NRR, squads and top performers.
              With a licensed provider this page renders real tournaments unchanged.</p>
            <Link className="btn btn-primary justify-self-start" to="/match/demo">Watch the live demo match</Link>
          </section>
          <FixtureList title="Next fixtures" items={fixtures.filter((f) => f.status === 'upcoming').slice(0, 3)}
            empty="No upcoming demo fixtures in this series." />
        </div>
      )}
      {tab === 'Schedule' && (
        <div className="grid md:grid-cols-2 gap-5 items-start">
          <FixtureList title="Upcoming" items={fixtures.filter((f) => f.status === 'upcoming')} empty="No upcoming fixtures." />
          <FixtureList title="Results" items={fixtures.filter((f) => f.status === 'completed')} empty="No completed fixtures yet." />
        </div>
      )}
      {tab === 'Points' && <PointsTable />}
      {tab === 'Top performers' && (
        <div className="grid md:grid-cols-2 gap-5 items-start">
          {[
            { title: 'Top run-scorers (demo)', rows: topScorers.map((p) => ({ p, v: `${p.stats.T20I.runs} runs` })) },
            { title: 'Top wicket-takers (demo)', rows: topWicketTakers.map((p) => ({ p, v: `${p.stats.T20I.wickets} wickets` })) },
          ].map((block) => (
            <section key={block.title} className="card" aria-label={block.title}>
              <div className="flex items-center justify-between mb-4"><h2 className="text-xl font-semibold">{block.title}</h2><DemoBadge /></div>
              <ul className="grid gap-3">
                {block.rows.map(({ p, v }, i) => (
                  <li key={p.id} className="flex items-center gap-3">
                    <strong className="w-6">{i + 1}</strong>
                    <span className="avatar" aria-hidden="true">{initials(p.name)}</span>
                    <span className="flex-1 min-w-0">
                      <Link className="title-link block truncate" to={`/player/${p.id}`}>{p.name}</Link>
                      <span className="muted text-xs">{teamById(p.teamId)?.name}</span>
                    </span>
                    <strong>{v}</strong>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
