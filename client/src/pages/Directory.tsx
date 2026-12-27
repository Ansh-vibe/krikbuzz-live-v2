import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Play } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DemoBadge, EmptyState, FixtureList, PageHead, ShareButton, StarButton, TeamBadge } from '../components/ui';
import {
  DEMO_FIXTURES, DEMO_NEWS, DEMO_PLAYERS, DEMO_POINTS, DEMO_TEAMS, DEMO_VIDEOS,
  demoRankings, playerById, squadOf, teamById,
} from '../data/demo';
import { PHOTOS, photoFor } from '../data/photos';
import type { RankFormat, RankKind } from '../data/demo';
import { initials } from '../lib/types';

export function Teams() {
  const { favTeams, toggleFav, snapshot, balls } = useApp();
  const sb = snapshot?.scoreboard;
  const liveBatting = useMemo(() => {
    if (!sb) return [];
    const map = new Map<string, number>();
    for (const b of balls.filter((x) => x.innings === sb.innings)) {
      map.set(b.batter, (map.get(b.batter) ?? 0) + b.batterRuns);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  }, [balls, sb]);
  return (
    <>
      <PageHead eyebrow="Teams" title="Teams & squads" demo
        sub="Fictional demo teams with full squads. Star teams to personalise your home page. The live innings leaders below are computed from real demo-match balls." />
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        {DEMO_TEAMS.map((t) => (
          <article key={t.id} className="card grid gap-2.5 justify-items-center text-center content-start hover:-translate-y-1 transition-transform">
            <TeamBadge teamId={t.id} size={56} />
            <strong><Link className="title-link" to={`/team/${t.id}`}>{t.name}</Link></strong>
            <span className="muted text-sm">{t.city} · Captain {t.captain}</span>
            <span className="muted text-sm">Founded {t.founded} · {t.titles} demo title{t.titles === 1 ? '' : 's'}</span>
            <StarButton active={favTeams.includes(t.id)} label={t.name} onClick={() => toggleFav('teams', t.id, t.name)} />
          </article>
        ))}
      </div>
      {sb && liveBatting.length > 0 && (
        <section className="card" aria-label="Live innings leaders">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <h2 className="text-xl font-semibold">Leading this innings — {sb.battingTeam}</h2>
            <span className="live-badge"><span className="live-dot" /> Live</span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {liveBatting.map(([name, runs]) => (
              <article key={name} className="rounded-3xl border p-5 grid gap-1.5 justify-items-center text-center"
                style={{ borderColor: 'var(--border)', background: 'var(--bg-soft)' }}>
                <span className="avatar avatar-lg" aria-hidden="true">{initials(name)}</span>
                <strong>{name}</strong>
                <span className="text-2xl font-bold" style={{ color: 'var(--green-dark)' }}>{runs} runs</span>
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

export function TeamProfile() {
  const { id } = useParams();
  const { favTeams, favPlayers, toggleFav } = useApp();
  const t = id ? teamById(id) : undefined;
  if (!t) return <EmptyState title="Team not found" text="That demo team does not exist."
    action={<Link className="btn btn-primary" to="/teams">All teams</Link>} />;
  const fixtures = DEMO_FIXTURES.filter((f) => (f.home === t.id || f.away === t.id) && f.status === 'upcoming');
  const results = DEMO_FIXTURES.filter((f) => (f.home === t.id || f.away === t.id) && f.status === 'completed');
  const row = DEMO_POINTS.find((r) => r.team.id === t.id);
  return (
    <div className="grid gap-6">
      <section className="card flex gap-5 items-center flex-wrap">
        <TeamBadge teamId={t.id} size={84} />
        <div className="min-w-0">
          <p className="eyebrow">{t.city} <DemoBadge /></p>
          <h1 className="text-3xl md:text-4xl font-bold mt-1">{t.name}</h1>
          <p className="muted mt-1">Captain {t.captain} · Coach {t.coach} · {t.homeGround}</p>
          <p className="muted">Founded {t.founded} · {t.titles} demo titles
            {row && <> · League: {row.points} pts, NRR {row.nrr > 0 ? '+' : ''}{row.nrr.toFixed(3)}</>}</p>
          <div className="flex gap-3 flex-wrap mt-4">
            <button type="button" className="btn btn-ghost" onClick={() => toggleFav('teams', t.id, t.name)}>
              {favTeams.includes(t.id) ? '★ Favourited' : '☆ Favourite team'}
            </button>
            <ShareButton label="Team" />
          </div>
        </div>
      </section>
      <section className="card" aria-label="Squad">
        <div className="flex items-center justify-between mb-4"><h2 className="text-xl font-semibold">Squad</h2><DemoBadge /></div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {squadOf(t.id).map((p) => (
            <article key={p.id} className="rounded-3xl border p-5 grid gap-1.5 justify-items-center text-center"
              style={{ borderColor: 'var(--border)', background: 'var(--bg-soft)' }}>
              <span className="avatar avatar-lg" aria-hidden="true">{initials(p.name)}</span>
              <strong><Link className="title-link" to={`/player/${p.id}`}>{p.name}</Link></strong>
              <span className="muted text-sm">{p.role} · {p.battingStyle}</span>
              <StarButton active={favPlayers.includes(p.id)} label={p.name} onClick={() => toggleFav('players', p.id, p.name)} />
            </article>
          ))}
        </div>
      </section>
      <div className="grid md:grid-cols-2 gap-5 items-start">
        <FixtureList title="Upcoming fixtures" items={fixtures} empty="No upcoming demo fixtures for this team." />
        <FixtureList title="Recent results" items={results} empty="No completed demo results for this team yet." />
      </div>
    </div>
  );
}

export function Players() {
  const { favPlayers, toggleFav } = useApp();
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('All');
  const [team, setTeam] = useState('All');
  const items = DEMO_PLAYERS.filter((p) =>
    p.name.toLowerCase().includes(query.toLowerCase()) &&
    (role === 'All' || p.role === role) && (team === 'All' || p.teamId === team));
  return (
    <>
      <PageHead eyebrow="Players" title="Player directory" demo
        sub="Fictional demo squads with illustrative career tables. Star players to build your personalised home feed." />
      <div className="flex gap-3 flex-wrap mb-6">
        <input className="input flex-1 min-w-52" type="search" placeholder="Search players" value={query}
          onChange={(e) => setQuery(e.target.value)} aria-label="Search players" />
        <select className="input" value={role} onChange={(e) => setRole(e.target.value)} aria-label="Filter by role">
          {['All', 'Batter', 'Bowler', 'All-rounder', 'Wicket-keeper'].map((r) => <option key={r}>{r}</option>)}
        </select>
        <select className="input" value={team} onChange={(e) => setTeam(e.target.value)} aria-label="Filter by team">
          <option value="All">All teams</option>
          {DEMO_TEAMS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>
      {items.length === 0 ? (
        <EmptyState title="No players found" text="Try a different search or filter."
          action={<button type="button" className="btn btn-primary" onClick={() => { setQuery(''); setRole('All'); setTeam('All'); }}>Clear filters</button>} />
      ) : (
        <div className="grid md:grid-cols-2 gap-x-12">
          {items.map((p) => (
            <article key={p.id} className="rule-row flex items-center gap-4">
              <span className="avatar avatar-lg" aria-hidden="true">{initials(p.name)}</span>
              <span className="flex-1 min-w-0">
                <strong className="display text-lg block truncate"><Link className="title-link" to={`/player/${p.id}`}>{p.name}</Link></strong>
                <span className="muted text-sm">{teamById(p.teamId)?.name} · {p.role}</span>
              </span>
              <span className="text-right">
                <strong className="display text-lg block" style={{ color: 'var(--green)' }}>{p.credits.toFixed(1)}</strong>
                <span className="muted text-[11px] uppercase tracking-widest">credits</span>
              </span>
              <StarButton active={favPlayers.includes(p.id)} label={p.name} onClick={() => toggleFav('players', p.id, p.name)} />
            </article>
          ))}
        </div>
      )}
    </>
  );
}

export function PlayerProfile() {
  const { id } = useParams();
  const { favPlayers, toggleFav } = useApp();
  const p = id ? playerById(id) : undefined;
  if (!p) return <EmptyState title="Player not found" text="That demo player does not exist."
    action={<Link className="btn btn-primary" to="/players">All players</Link>} />;
  const team = teamById(p.teamId);
  return (
    <div className="grid gap-6">
      <section className="relative overflow-hidden" style={{ borderRadius: 12 }}>
        <img src={PHOTOS.batsmanCut} alt="" className="photo absolute inset-0" />
        <div className="photo-shade" />
        <div className="relative p-6 md:p-9 flex gap-5 items-end flex-wrap" style={{ color: '#f5f7fa', minHeight: 320 }}>
        <span className="avatar avatar-xl" aria-hidden="true" style={{ background: '#b7f34a', color: '#131a05' }}>{initials(p.name)}</span>
        <div className="min-w-0">
          <p className="flex items-center gap-2.5"><span className="text-[11px] font-extrabold uppercase tracking-[.18em]" style={{ color: '#b7f34a' }}>{p.role}</span> <DemoBadge /></p>
          <h1 className="display text-4xl md:text-6xl font-bold mt-1">{p.name}</h1>
          <p className="mt-1" style={{ color: '#cbd5e1' }}>
            <Link className="title-link" to={`/team/${p.teamId}`}>{team?.name}</Link>
            {' '}· Age {p.age} · {p.battingStyle} · {p.bowlingStyle}
          </p>
          <div className="flex gap-3 flex-wrap mt-4">
            <button type="button" className="btn btn-ghost" onClick={() => toggleFav('players', p.id, p.name)}>
              {favPlayers.includes(p.id) ? '★ Favourited' : '☆ Favourite player'}
            </button>
            <ShareButton label="Profile" />
            <Link className="btn btn-primary" to="/fantasy">Pick in Fantasy XI</Link>
          </div>
        </div>
        </div>
      </section>
      <section className="card" aria-label="Career statistics">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <h2 className="text-xl font-semibold">Career statistics</h2><DemoBadge text="Illustrative" />
        </div>
        <div className="table-wrap"><table className="data-table">
          <thead><tr><th>Format</th><th>Matches</th><th>Runs</th><th>Average</th><th>Strike rate</th><th>Wickets</th><th>Economy</th><th>Best</th></tr></thead>
          <tbody>
            {(['Test', 'ODI', 'T20I'] as const).map((f) => (
              <tr key={f}><td><strong>{f}</strong></td><td>{p.stats[f].matches}</td><td>{p.stats[f].runs}</td>
                <td>{p.stats[f].avg}</td><td>{p.stats[f].sr}</td><td>{p.stats[f].wickets}</td>
                <td>{p.stats[f].econ}</td><td>{p.stats[f].best}</td></tr>
            ))}
          </tbody>
        </table></div>
        <p className="muted text-sm mt-3">Demo career numbers for a fictional player — profile layout only, not real records.</p>
      </section>
      <section className="card" aria-label="Ratings">
        <h2 className="text-xl font-semibold mb-4">Demo ratings</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[['Batting', p.rating.batting], ['Bowling', p.rating.bowling], ['All-rounder', p.rating.allRounder], ['Fantasy credits', p.credits.toFixed(1)]].map(([k, v]) => (
            <div key={k} className="rounded-2xl border p-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-soft)' }}>
              <p className="muted text-sm">{k}</p><strong className="text-2xl" style={{ color: 'var(--green-dark)' }}>{v}</strong>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function Rankings() {
  const { favPlayers, toggleFav } = useApp();
  const [format, setFormat] = useState<RankFormat>('T20I');
  const [kind, setKind] = useState<RankKind>('Batting');
  const rows = demoRankings(format, kind);
  return (
    <>
      <PageHead eyebrow="Rankings" title="Player & team rankings" demo
        sub="Illustrative demo ratings for fictional players and teams. A licensed rankings feed drops into this table without UI changes." />
      <div className="flex gap-4 flex-wrap mb-6">
        <div className="flex gap-2 flex-wrap" role="group" aria-label="Format">
          {(['Test', 'ODI', 'T20I'] as RankFormat[]).map((f) => (
            <button key={f} type="button" aria-pressed={format === f} onClick={() => setFormat(f)}
              className={format === f ? 'filter-chip filter-on' : 'filter-chip'}>{f}</button>
          ))}
        </div>
        <div className="flex gap-2 flex-wrap" role="group" aria-label="Ranking type">
          {(['Batting', 'Bowling', 'All-rounder', 'Teams'] as RankKind[]).map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}
              className={kind === k ? 'filter-chip filter-on' : 'filter-chip'}>{k}</button>
          ))}
        </div>
      </div>
      <section className="card" aria-label={`${format} ${kind} rankings`}>
        <div className="flex items-center justify-between mb-4"><h2 className="text-xl font-semibold">{format} · {kind}</h2><DemoBadge /></div>
        <div className="table-wrap"><table className="data-table">
          <thead><tr><th>#</th><th>{kind === 'Teams' ? 'Team' : 'Player'}</th><th>{kind === 'Teams' ? 'City' : 'Team'}</th><th>Rating</th><th aria-label="Favourite" /></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><strong>{r.rank}</strong></td>
                <td><Link className="title-link" to={kind === 'Teams' ? `/team/${r.id}` : `/player/${r.id}`}>{r.name}</Link></td>
                <td>{r.team}</td><td><strong>{r.rating}</strong></td>
                <td>{kind !== 'Teams' && (
                  <StarButton active={favPlayers.includes(r.id)} label={r.name}
                    onClick={() => toggleFav('players', r.id, r.name)} />
                )}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </section>
    </>
  );
}

export function Videos() {
  const { toast } = useApp();
  const [cat, setCat] = useState('All');
  const cats = ['All', ...new Set(DEMO_VIDEOS.map((v) => v.category))];
  const items = DEMO_VIDEOS.filter((v) => cat === 'All' || v.category === cat);
  return (
    <>
      <PageHead eyebrow="Videos" title="Highlights & features" demo
        sub="Demo video cards — no fake playback. In production these slots carry licensed highlights; here clicking tells you exactly that." />
      <div className="flex gap-2 flex-wrap mb-6" role="group" aria-label="Video categories">
        {cats.map((c) => (
          <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}
            className={cat === c ? 'filter-chip filter-on' : 'filter-chip'}>{c}</button>
        ))}
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
        {items.map((v, i) => (
          <article key={v.id}>
            <button type="button" className="photo-frame block w-full text-left relative"
              style={{ height: 200 }}
              aria-label={`Play demo video: ${v.title}`}
              onClick={() => toast('Demo card — no video is embedded. Licensed highlights would play here.')}>
              <img src={photoFor(i + 2, 900)} alt="" className="photo" loading="lazy" />
              <span className="photo-shade" />
              <span className="absolute bottom-3 left-3 inline-flex items-center gap-2 text-sm font-bold" style={{ color: '#f5f7fa' }}>
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-full" style={{ background: '#b7f34a', color: '#131a05' }}><Play size={18} fill="currentColor" /></span>
                {v.duration} · Demo
              </span>
            </button>
            <p className="flex gap-2 items-center mt-4"><span className="chip-tag">{v.category}</span><DemoBadge text="Demo card" /></p>
            <h2 className="display text-lg font-bold leading-snug mt-2">{v.title}</h2>
          </article>
        ))}
      </div>
    </>
  );
}

export function SearchResults() {
  const [params] = useSearchParams();
  const q = (params.get('q') ?? '').trim().toLowerCase();
  const { snapshot } = useApp();
  const players = DEMO_PLAYERS.filter((p) => p.name.toLowerCase().includes(q));
  const teams = DEMO_TEAMS.filter((t) => t.name.toLowerCase().includes(q));
  const news = DEMO_NEWS.filter((a) => (a.title + a.excerpt).toLowerCase().includes(q));
  const liveHit = snapshot && `${snapshot.homeTeam} ${snapshot.awayTeam}`.toLowerCase().includes(q);
  const total = players.length + teams.length + news.length + (liveHit ? 1 : 0);
  return (
    <>
      <PageHead eyebrow="Search" title={q ? `Results for “${params.get('q')}”` : 'Search'}
        sub={q ? `${total} result(s) across the live demo match, demo teams, players and news.` : 'Use the search bar above to find players, teams, matches and news.'} />
      {q && total === 0 && (
        <EmptyState title="No results found" text={`Nothing matches “${params.get('q')}” in the demo dataset. Try a player surname or a team city.`}
          action={<Link className="btn btn-primary" to="/players">Browse players</Link>} />
      )}
      <div className="grid gap-6">
        {liveHit && snapshot && (
          <section className="card grid gap-2 justify-items-start">
            <span className="live-badge"><span className="live-dot" /> Live demo match</span>
            <strong className="text-lg">{snapshot.homeTeam} vs {snapshot.awayTeam}</strong>
            <Link className="btn btn-primary" to="/match/demo">Open match centre</Link>
          </section>
        )}
        {teams.length > 0 && (
          <section className="card" aria-label="Team results">
            <h2 className="text-xl font-semibold mb-4">Teams <DemoBadge /></h2>
            <ul className="grid gap-3">
              {teams.map((t) => (
                <li key={t.id} className="flex items-center gap-3">
                  <TeamBadge teamId={t.id} />
                  <Link className="title-link" to={`/team/${t.id}`}>{t.name}</Link>
                  <span className="muted text-sm">{t.city}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {players.length > 0 && (
          <section className="card" aria-label="Player results">
            <h2 className="text-xl font-semibold mb-4">Players <DemoBadge /></h2>
            <ul className="grid gap-3">
              {players.slice(0, 12).map((p) => (
                <li key={p.id} className="flex items-center gap-3">
                  <span className="avatar" aria-hidden="true">{initials(p.name)}</span>
                  <Link className="title-link" to={`/player/${p.id}`}>{p.name}</Link>
                  <span className="muted text-sm">{teamById(p.teamId)?.name} · {p.role}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {news.length > 0 && (
          <section className="card" aria-label="News results">
            <h2 className="text-xl font-semibold mb-4">News <DemoBadge text="Sample" /></h2>
            <ul className="grid gap-3">
              {news.map((a) => (
                <li key={a.slug}>
                  <span className="chip-tag">{a.category}</span>
                  <p className="mt-1"><Link className="title-link" to={`/news/${a.slug}`}>{a.title}</Link></p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
