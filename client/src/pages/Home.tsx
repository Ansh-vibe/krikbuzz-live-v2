import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, MessageCircle, Sparkles, Trophy, Zap } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ScoreCard, PredictionPanel, LeaderboardPanel } from '../components/panels';
import { DemoBadge, StarButton, TeamBadge } from '../components/ui';
import { DEMO_FIXTURES, DEMO_NEWS, DEMO_POINTS, DEMO_SERIES, DEMO_TEAMS, DEMO_VIDEOS, playerById, teamById, topScorers } from '../data/demo';
import { fmtRate, initials } from '../lib/types';

const fade = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-40px' },
  transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const },
};

export default function Home() {
  const { snapshot, favTeams, favPlayers, toggleFav } = useApp();
  const sb = snapshot?.scoreboard;
  const hasFavs = favTeams.length > 0 || favPlayers.length > 0;
  const favNews = DEMO_NEWS.slice(0, 3);

  return (
    <div className="grid gap-12">
      {/* Hero + live card */}
      <section className="grid lg:grid-cols-2 gap-8 items-center pt-2">
        <motion.div {...fade}>
          <p className="eyebrow">Krikbuzz Live · Demo T20, always on</p>
          <h1 className="text-4xl md:text-6xl font-bold leading-[1.08] tracking-tight mt-3">
            Every ball.<br />Every run.<br />
            <span style={{ color: 'var(--green)' }}>Every moment.</span>
          </h1>
          <p className="muted text-lg mt-4 max-w-lg">
            A full cricket platform: live match centre, ball-by-ball commentary, predictions,
            fan chat, fantasy XI builder and answers grounded in real match data.
          </p>
          <div className="flex gap-3 flex-wrap mt-7">
            <Link className="btn btn-primary btn-lg" to="/match/demo"><Zap size={18} /> Watch live</Link>
            <Link className="btn btn-ghost btn-lg" to="/predictions"><Trophy size={18} /> Predict the over</Link>
          </div>
          <ul className="flex gap-2 flex-wrap mt-6">
            {['Ball every 2.5 seconds', 'Replay-safe reconnects', 'No invented numbers'].map((t) => (
              <li key={t} className="rounded-full border px-4 py-2 text-sm font-medium shadow-sm"
                style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>{t}</li>
            ))}
          </ul>
        </motion.div>
        <motion.div {...fade}><ScoreCard /></motion.div>
      </section>

      {/* Live ticker strip */}
      {sb && snapshot && (
        <motion.section {...fade} aria-label="Live match ticker">
          <div className="flex gap-4 overflow-x-auto no-scrollbar pb-1">
            <Link to="/match/demo" className="card !p-5 min-w-72 no-underline shrink-0 hover:-translate-y-1 transition-transform" style={{ color: 'var(--text)' }}>
              <span className="live-badge"><span className="live-dot" /> Live demo</span>
              <p className="font-semibold mt-3">{snapshot.homeTeam} vs {snapshot.awayTeam}</p>
              <p className="text-2xl font-bold mt-1">{sb.battingTeam} {sb.runs}/{sb.wickets} <span className="muted text-sm font-medium">({sb.overs} ov · RR {fmtRate(sb.runRate)})</span></p>
              <p className="font-semibold text-sm mt-2" style={{ color: 'var(--green)' }}>Open match centre →</p>
            </Link>
            {DEMO_FIXTURES.filter((f) => f.status === 'upcoming').slice(0, 3).map((f) => (
              <Link key={f.id} to="/schedule" className="card !p-5 min-w-72 no-underline shrink-0 hover:-translate-y-1 transition-transform" style={{ color: 'var(--text)' }}>
                <span className="chip-tag">{f.format} · Upcoming</span> <DemoBadge />
                <p className="font-semibold mt-3">{teamById(f.home)?.name} vs {teamById(f.away)?.name}</p>
                <p className="muted text-sm mt-1">{f.series}<br />{f.when}</p>
              </Link>
            ))}
            {DEMO_FIXTURES.filter((f) => f.status === 'completed').slice(0, 2).map((f) => (
              <Link key={f.id} to="/results" className="card !p-5 min-w-72 no-underline shrink-0 hover:-translate-y-1 transition-transform" style={{ color: 'var(--text)' }}>
                <span className="chip-tag">Result</span> <DemoBadge />
                <p className="font-semibold mt-3">{f.result}</p>
                <p className="muted text-sm mt-1">{f.scoreLine}</p>
              </Link>
            ))}
          </div>
        </motion.section>
      )}

      {/* Personalised section */}
      {hasFavs && (
        <motion.section {...fade} aria-label="Your favourites">
          <div className="mb-5">
            <h2 className="text-2xl md:text-3xl font-semibold">Your cricket, personalised</h2>
            <p className="muted">From your starred teams and players (saved on this device).</p>
          </div>
          <div className="grid md:grid-cols-2 gap-5">
            <div className="card grid gap-3 content-start">
              <h3 className="font-semibold text-lg">Favourite teams</h3>
              {favTeams.length === 0 ? <p className="empty">Star a team on the Teams page to pin it here.</p> :
                favTeams.map((id) => {
                  const t = teamById(id); if (!t) return null;
                  return (
                    <div key={id} className="flex items-center gap-3">
                      <TeamBadge teamId={id} />
                      <Link className="title-link flex-1" to={`/team/${id}`}>{t.name}</Link>
                      <StarButton active label={t.name} onClick={() => toggleFav('teams', id, t.name)} />
                    </div>
                  );
                })}
              <h3 className="font-semibold text-lg mt-2">Favourite players</h3>
              {favPlayers.length === 0 ? <p className="empty">Star a player to follow them here.</p> :
                favPlayers.map((id) => {
                  const p = playerById(id); if (!p) return null;
                  return (
                    <div key={id} className="flex items-center gap-3">
                      <span className="avatar" aria-hidden="true">{initials(p.name)}</span>
                      <Link className="title-link flex-1" to={`/player/${id}`}>{p.name}</Link>
                      <span className="muted text-sm">{teamById(p.teamId)?.short} · {p.role}</span>
                      <StarButton active label={p.name} onClick={() => toggleFav('players', id, p.name)} />
                    </div>
                  );
                })}
            </div>
            <div className="card grid gap-3 content-start">
              <h3 className="font-semibold text-lg">For you <DemoBadge text="Sample feed" /></h3>
              {favNews.map((a) => (
                <div key={a.slug}>
                  <span className="chip-tag">{a.category}</span>
                  <p className="mt-1.5"><Link className="title-link" to={`/news/${a.slug}`}>{a.title}</Link></p>
                  <p className="muted text-sm">{a.excerpt}</p>
                </div>
              ))}
            </div>
          </div>
        </motion.section>
      )}

      {/* News + points preview */}
      <motion.section {...fade} className="grid lg:grid-cols-3 gap-5 items-start" aria-label="News and points">
        <div className="lg:col-span-2">
          <div className="flex items-end justify-between gap-3 mb-5 flex-wrap">
            <h2 className="text-2xl md:text-3xl font-semibold">Trending cricket news</h2>
            <Link className="font-semibold no-underline inline-flex items-center gap-1" to="/news">All news <ArrowRight size={16} /></Link>
          </div>
          <div className="grid sm:grid-cols-2 gap-5">
            {DEMO_NEWS.slice(0, 4).map((a) => (
              <article key={a.slug} className="card !p-5 grid gap-3 content-start hover:-translate-y-1 transition-transform">
                <div className="news-thumb" style={{ background: `linear-gradient(135deg, hsl(${a.hue} 65% 32%), hsl(${(a.hue + 60) % 360} 70% 52%))` }} aria-hidden="true">
                  <span>{a.category}</span>
                </div>
                <p className="flex gap-2 items-center"><span className="chip-tag">{a.category}</span><DemoBadge text="Sample" /></p>
                <h3 className="text-lg leading-snug"><Link className="title-link" to={`/news/${a.slug}`}>{a.title}</Link></h3>
                <p className="muted text-sm">{a.excerpt}</p>
              </article>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-xl font-semibold">Points table</h2><DemoBadge />
          </div>
          <div className="table-wrap">
            <table className="data-table !min-w-0">
              <thead><tr><th>#</th><th>Team</th><th>Pts</th><th>NRR</th></tr></thead>
              <tbody>
                {DEMO_POINTS.slice(0, 6).map((r, i) => (
                  <tr key={r.team.id}>
                    <td><strong>{i + 1}</strong></td>
                    <td><Link className="title-link" to={`/team/${r.team.id}`}>{r.team.short}</Link></td>
                    <td><strong>{r.points}</strong></td>
                    <td>{r.nrr > 0 ? '+' : ''}{r.nrr.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Link className="btn btn-ghost btn-block mt-4" to="/points">Full points table</Link>
        </div>
      </motion.section>

      {/* Series + teams/players */}
      <motion.section {...fade} aria-label="Featured series">
        <h2 className="text-2xl md:text-3xl font-semibold mb-5">Featured series <DemoBadge /></h2>
        <div className="grid md:grid-cols-3 gap-5">
          {DEMO_SERIES.map((s) => (
            <Link key={s.id} to={`/series/${s.id}`} className="card no-underline grid gap-2 content-start hover:-translate-y-1 transition-transform" style={{ color: 'var(--text)' }}>
              <span className="chip-tag justify-self-start">{s.format}</span>
              <strong className="text-lg">{s.name}</strong>
              <span className="muted text-sm">{s.teams.length} demo teams · {s.window}</span>
              <span className="font-semibold text-sm" style={{ color: 'var(--green)' }}>Fixtures, points & top performers →</span>
            </Link>
          ))}
        </div>
      </motion.section>

      <motion.section {...fade} className="grid lg:grid-cols-2 gap-5 items-start" aria-label="Teams and players">
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold">Popular teams</h2>
            <Link className="font-semibold no-underline" to="/teams">All teams →</Link>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {DEMO_TEAMS.slice(0, 6).map((t) => (
              <div key={t.id} className="flex items-center gap-2.5 rounded-2xl border p-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-soft)' }}>
                <TeamBadge teamId={t.id} size={36} />
                <Link className="title-link text-sm flex-1 min-w-0 truncate" to={`/team/${t.id}`}>{t.name}</Link>
                <StarButton active={favTeams.includes(t.id)} label={t.name} onClick={() => toggleFav('teams', t.id, t.name)} />
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold">Top demo run-scorers</h2><DemoBadge />
          </div>
          <ul className="grid gap-3">
            {topScorers.map((p) => (
              <li key={p.id} className="flex items-center gap-3">
                <span className="avatar" aria-hidden="true">{initials(p.name)}</span>
                <span className="flex-1 min-w-0">
                  <Link className="title-link block truncate" to={`/player/${p.id}`}>{p.name}</Link>
                  <span className="muted text-xs">{teamById(p.teamId)?.name} · {p.role}</span>
                </span>
                <strong>{p.stats.T20I.runs} runs</strong>
                <StarButton active={favPlayers.includes(p.id)} label={p.name} onClick={() => toggleFav('players', p.id, p.name)} />
              </li>
            ))}
          </ul>
        </div>
      </motion.section>

      {/* Predict + leaderboard + videos */}
      <motion.section {...fade} className="grid lg:grid-cols-2 gap-5 items-start" aria-label="Play along">
        <div className="grid gap-5">
          <PredictionPanel />
          <div className="card grid gap-3 justify-items-start" style={{ background: 'var(--yellow-soft)' }}>
            <h2 className="text-xl font-semibold flex items-center gap-2"><Sparkles size={20} /> Ask the Match</h2>
            <p className="muted">“Who is the top scorer?” “What is the required rate?” Answers computed from stored balls — and honest refusals for anything else.</p>
            <div className="flex gap-3 flex-wrap">
              <Link className="btn btn-navy" to="/ask">Ask a question</Link>
              <Link className="btn btn-ghost" to="/fanzone"><MessageCircle size={16} /> Fan zone</Link>
            </div>
          </div>
        </div>
        <div className="grid gap-5">
          <LeaderboardPanel limit={5} />
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">Latest videos</h2>
              <Link className="font-semibold no-underline" to="/videos">All videos →</Link>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              {DEMO_VIDEOS.slice(0, 2).map((v) => (
                <Link key={v.id} to="/videos" className="no-underline grid gap-2" style={{ color: 'var(--text)' }}>
                  <div className="news-thumb !h-28" style={{ background: `linear-gradient(135deg, hsl(${v.hue} 65% 30%), hsl(${(v.hue + 60) % 360} 70% 50%))` }}>
                    <span>▶ {v.duration} · Demo</span>
                  </div>
                  <strong className="text-sm leading-snug">{v.title}</strong>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </motion.section>
    </div>
  );
}
