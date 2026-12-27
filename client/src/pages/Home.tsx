import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, MessageCircle, Play, Sparkles, Trophy, Zap } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ScoreCard, PredictionPanel, LeaderboardPanel } from '../components/panels';
import { DemoBadge, StarButton, TeamBadge } from '../components/ui';
import { DEMO_FIXTURES, DEMO_NEWS, DEMO_PLAYERS, DEMO_POINTS, DEMO_SERIES, DEMO_TEAMS, DEMO_VIDEOS, playerById, teamById, topScorers } from '../data/demo';
import { PHOTOS, photoFor } from '../data/photos';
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
  const [tickerFilter, setTickerFilter] = useState<'all' | 'live' | 'upcoming' | 'completed'>('all');
  const featured = DEMO_NEWS[0];
  const topWickets = [...DEMO_PLAYERS].sort((a, b) => b.stats.T20I.wickets - a.stats.T20I.wickets).slice(0, 5);
  const tickerFixtures = DEMO_FIXTURES.filter((f) => tickerFilter === 'all' || f.status === tickerFilter);

  return (
    <div className="grid gap-16 [&>*]:min-w-0">
      {/* Featured story + live scoreboard */}
      <section className="grid lg:grid-cols-12 gap-6 items-stretch" aria-label="Featured story and live match">
        <motion.article {...fade} className="lg:col-span-7 relative overflow-hidden h-[520px] lg:h-[640px]" style={{ borderRadius: 12 }}>
          <img src={PHOTOS.stadiumNight} alt="Cricket stadium under floodlights at night" className="photo absolute inset-0" />
          <div className="photo-shade" />
          <div className="relative h-full flex flex-col justify-end p-6 md:p-9" style={{ color: '#f5f7fa' }}>
            <p className="flex items-center gap-2.5 flex-wrap">
              <span className="text-[11px] font-extrabold uppercase tracking-[.18em]" style={{ color: '#b7f34a' }}>{featured.category}</span>
              <DemoBadge text="Sample story" />
            </p>
            <h1 className="display text-4xl md:text-[3.4rem] font-bold leading-[1.02] mt-3 max-w-2xl">
              <Link to={`/news/${featured.slug}`} className="no-underline" style={{ color: '#f5f7fa' }}>{featured.title}</Link>
            </h1>
            <p className="mt-3 max-w-xl text-[1.02rem] leading-relaxed" style={{ color: '#cbd5e1' }}>{featured.excerpt}</p>
            <p className="mt-4 text-sm font-medium" style={{ color: '#94a3b8' }}>
              {featured.author} · {featured.date} · {featured.readMins} min read
            </p>
            <div className="flex gap-3 flex-wrap mt-6">
              <Link className="btn btn-primary btn-lg" to={`/news/${featured.slug}`}>Read the story <ArrowRight size={17} /></Link>
              <Link className="btn btn-lg" to="/match/demo" style={{ borderColor: 'rgba(245,247,250,.4)', color: '#f5f7fa' }}>
                <Zap size={17} /> Watch live
              </Link>
            </div>
          </div>
        </motion.article>
        <motion.div {...fade} className="lg:col-span-5 grid gap-6 content-start">
          <div>
            <p className="eyebrow">Live match centre · Demo T20, always on</p>
            <h2 className="display text-3xl md:text-4xl font-bold leading-tight mt-2">
              Every ball. Every run. <span style={{ color: 'var(--lime)' }}>Every moment.</span>
            </h2>
          </div>
          <ScoreCard />
          <ul className="flex gap-x-5 gap-y-1.5 flex-wrap text-sm font-medium" style={{ color: 'var(--muted)' }}>
            {['Ball every 2.5 seconds', 'Replay-safe reconnects', 'No invented numbers'].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <span aria-hidden="true" className="inline-block w-1.5 h-1.5" style={{ background: 'var(--lime)' }} />{t}
              </li>
            ))}
          </ul>
        </motion.div>
      </section>

      {/* Match ticker */}
      {sb && snapshot && (
        <motion.section {...fade} aria-label="Match ticker">
          <div className="section-head">
            <h2>Matches</h2>
            <div className="flex gap-2 flex-wrap" role="group" aria-label="Filter ticker">
              {(['all', 'live', 'upcoming', 'completed'] as const).map((f) => (
                <button key={f} type="button" aria-pressed={tickerFilter === f} onClick={() => setTickerFilter(f)}
                  className={tickerFilter === f ? 'filter-chip filter-on' : 'filter-chip'}>
                  {f === 'all' ? 'All' : f === 'live' ? 'Live' : f === 'upcoming' ? 'Upcoming' : 'Completed'}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-4 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 min-w-0">
            {(tickerFilter === 'all' || tickerFilter === 'live') && (
              <Link to="/match/demo" className="card !p-5 min-w-80 no-underline shrink-0" style={{ color: 'var(--text)', borderTop: '3px solid var(--red)' }}>
                <span className="live-badge"><span className="live-dot" /> Live demo</span>
                <p className="display font-semibold text-lg mt-3">{snapshot.homeTeam} vs {snapshot.awayTeam}</p>
                <p className="score-xl text-4xl mt-2">{sb.runs}/{sb.wickets}
                  <span className="muted text-sm font-medium ml-2">({sb.overs} ov · RR {fmtRate(sb.runRate)})</span></p>
                <p className="muted text-sm mt-1">{sb.battingTeam} batting{sb.target !== null && <> · target {sb.target}</>}</p>
                <p className="font-semibold text-sm mt-3" style={{ color: 'var(--green)' }}>Open match centre →</p>
              </Link>
            )}
            {tickerFixtures.map((f) => (
              <Link key={f.id} to={f.status === 'upcoming' ? '/schedule' : '/results'}
                className="card !p-5 min-w-72 no-underline shrink-0" style={{ color: 'var(--text)' }}>
                <p className="flex gap-2 items-center"><span className="chip-tag">{f.format} · {f.status}</span><DemoBadge /></p>
                <p className="display font-semibold text-lg mt-3">{teamById(f.home)?.name} vs {teamById(f.away)?.name}</p>
                {f.result
                  ? <><p className="font-semibold mt-1">{f.result}</p><p className="muted text-sm">{f.scoreLine}</p></>
                  : <p className="muted text-sm mt-1">{f.series}<br />{f.when} · {f.venue}</p>}
              </Link>
            ))}
            {tickerFilter === 'live' && tickerFixtures.length === 0 && (
              <p className="muted self-center">One live demo match right now — the card on the left.</p>
            )}
          </div>
        </motion.section>
      )}

      {/* Personalised */}
      {hasFavs && (
        <motion.section {...fade} aria-label="Your favourites">
          <div className="section-head">
            <div>
              <h2>Your cricket, personalised</h2>
              <p className="muted mt-1">From your starred teams and players (saved on this device).</p>
            </div>
          </div>
          <div className="grid md:grid-cols-2 gap-10">
            <div>
              <h3 className="display font-semibold text-lg mb-2">Favourite teams</h3>
              {favTeams.length === 0 ? <p className="empty">Star a team on the Teams page to pin it here.</p> :
                favTeams.map((id) => {
                  const t = teamById(id); if (!t) return null;
                  return (
                    <div key={id} className="rule-row flex items-center gap-3">
                      <TeamBadge teamId={id} />
                      <Link className="title-link flex-1" to={`/team/${id}`}>{t.name}</Link>
                      <StarButton active label={t.name} onClick={() => toggleFav('teams', id, t.name)} />
                    </div>
                  );
                })}
              <h3 className="display font-semibold text-lg mt-6 mb-2">Favourite players</h3>
              {favPlayers.length === 0 ? <p className="empty">Star a player to follow them here.</p> :
                favPlayers.map((id) => {
                  const p = playerById(id); if (!p) return null;
                  return (
                    <div key={id} className="rule-row flex items-center gap-3">
                      <span className="avatar" aria-hidden="true">{initials(p.name)}</span>
                      <Link className="title-link flex-1" to={`/player/${id}`}>{p.name}</Link>
                      <span className="muted text-sm">{teamById(p.teamId)?.short} · {p.role}</span>
                      <StarButton active label={p.name} onClick={() => toggleFav('players', id, p.name)} />
                    </div>
                  );
                })}
            </div>
            <div>
              <h3 className="display font-semibold text-lg mb-2">For you <DemoBadge text="Sample feed" /></h3>
              {DEMO_NEWS.slice(0, 3).map((a) => (
                <div key={a.slug} className="rule-row">
                  <span className="chip-tag">{a.category}</span>
                  <p className="mt-1.5"><Link className="title-link" to={`/news/${a.slug}`}>{a.title}</Link></p>
                  <p className="muted text-sm">{a.excerpt}</p>
                </div>
              ))}
            </div>
          </div>
        </motion.section>
      )}

      {/* Editorial news — white band */}
      <section className="band-light" aria-label="Latest cricket news">
        <div className="max-w-7xl mx-auto px-4">
          <motion.div {...fade}>
            <div className="section-head">
              <h2>Latest cricket news</h2>
              <Link className="font-semibold no-underline inline-flex items-center gap-1" to="/news">All news <ArrowRight size={16} /></Link>
            </div>
            <div className="grid lg:grid-cols-12 gap-8">
              <article className="lg:col-span-6">
                <Link to={`/news/${DEMO_NEWS[1].slug}`} className="no-underline block" style={{ color: 'inherit' }}>
                  <div className="photo-frame" style={{ height: 340 }}>
                    <img src={photoFor(1, 1200)} alt="Batsman playing a shot in a cricket match" className="photo" loading="lazy" />
                  </div>
                  <p className="flex gap-2 items-center mt-4"><span className="chip-tag">{DEMO_NEWS[1].category}</span><DemoBadge text="Sample" /></p>
                  <h3 className="display text-3xl font-bold leading-tight mt-2">{DEMO_NEWS[1].title}</h3>
                  <p className="muted mt-2">{DEMO_NEWS[1].excerpt}</p>
                  <p className="muted text-sm mt-3 font-medium">{DEMO_NEWS[1].author} · {DEMO_NEWS[1].date}</p>
                </Link>
              </article>
              <div className="lg:col-span-3 grid gap-8 content-start">
                {DEMO_NEWS.slice(2, 4).map((a, i) => (
                  <article key={a.slug}>
                    <Link to={`/news/${a.slug}`} className="no-underline block" style={{ color: 'inherit' }}>
                      <div className="photo-frame" style={{ height: 150 }}>
                        <img src={photoFor(i + 2, 800)} alt="" className="photo" loading="lazy" />
                      </div>
                      <p className="flex gap-2 items-center mt-3"><span className="chip-tag">{a.category}</span><DemoBadge text="Sample" /></p>
                      <h3 className="display text-xl font-bold leading-snug mt-1.5">{a.title}</h3>
                      <p className="muted text-sm mt-1.5 font-medium">{a.author} · {a.date}</p>
                    </Link>
                  </article>
                ))}
              </div>
              <aside className="lg:col-span-3" aria-label="Trending headlines">
                <h3 className="display text-sm font-bold uppercase tracking-[.16em] mb-1">Trending</h3>
                {DEMO_NEWS.slice(4, 9).map((a, i) => (
                  <div key={a.slug} className="rule-row flex gap-3">
                    <span className="rank-num">{i + 1}</span>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: 'var(--green)' }}>{a.category}</p>
                      <Link className="title-link leading-snug" to={`/news/${a.slug}`}>{a.title}</Link>
                    </div>
                  </div>
                ))}
              </aside>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Cricket today + tournament spotlight */}
      <motion.section {...fade} className="grid lg:grid-cols-12 gap-10 items-start" aria-label="Cricket today and tournament spotlight">
        <div className="lg:col-span-7">
          <div className="section-head"><h2>Cricket today</h2><DemoBadge /></div>
          {DEMO_FIXTURES.slice(0, 5).map((f) => (
            <div key={f.id} className="rule-row flex items-center gap-4 flex-wrap">
              <span className="chip-tag">{f.format}</span>
              <div className="flex-1 min-w-52">
                <p className="display font-semibold">{teamById(f.home)?.name} vs {teamById(f.away)?.name}</p>
                <p className="muted text-sm">{f.series} · {f.venue}</p>
              </div>
              <p className="text-sm font-medium text-right">
                {f.result ? <>{f.result}<span className="muted block">{f.scoreLine}</span></> : f.when}
              </p>
            </div>
          ))}
          <div className="flex gap-3 mt-5 flex-wrap">
            <Link className="btn btn-ghost" to="/schedule">Full schedule</Link>
            <Link className="btn btn-ghost" to="/results">All results</Link>
          </div>
          <div className="photo-frame mt-8" style={{ height: 220 }}>
            <img src={PHOTOS.stadiumDay} alt="Packed cricket stadium in daylight" className="photo" loading="lazy" />
            <div className="photo-shade" />
            <div className="absolute bottom-0 left-0 p-5" style={{ color: '#f5f7fa' }}>
              <p className="text-[11px] font-extrabold uppercase tracking-[.18em]" style={{ color: '#b7f34a' }}>Tournament spotlight</p>
              <p className="display text-2xl font-bold mt-1">{DEMO_SERIES[0].name}</p>
              <p className="text-sm" style={{ color: '#cbd5e1' }}>{DEMO_SERIES[0].teams.length} demo teams · {DEMO_SERIES[0].window}</p>
            </div>
          </div>
        </div>
        <div className="lg:col-span-5">
          <div className="section-head">
            <h2>Points table</h2>
            <Link className="font-semibold no-underline" to="/points">Full table →</Link>
          </div>
          <div className="table-wrap">
            <table className="data-table !min-w-0">
              <thead><tr><th>#</th><th>Team</th><th>P</th><th>W</th><th>Pts</th><th>NRR</th></tr></thead>
              <tbody>
                {DEMO_POINTS.slice(0, 6).map((r, i) => (
                  <tr key={r.team.id} style={i < 4 ? { boxShadow: 'inset 3px 0 0 var(--lime)' } : undefined}>
                    <td><strong className="display">{i + 1}</strong></td>
                    <td><Link className="title-link" to={`/team/${r.team.id}`}>{r.team.short}</Link></td>
                    <td>{r.played}</td><td>{r.won}</td>
                    <td><strong>{r.points}</strong></td>
                    <td>{r.nrr > 0 ? '+' : ''}{r.nrr.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted text-xs mt-3">Top four marked — demo standings, labelled as sample data.</p>
          <div className="grid gap-2 mt-6">
            {DEMO_SERIES.map((s) => (
              <Link key={s.id} to={`/series/${s.id}`} className="rule-row flex items-center gap-3 no-underline" style={{ color: 'var(--text)' }}>
                <span className="chip-tag">{s.format}</span>
                <span className="display font-semibold flex-1">{s.name}</span>
                <span className="muted text-sm hidden sm:inline">{s.window}</span>
                <ArrowRight size={16} />
              </Link>
            ))}
          </div>
        </div>
      </motion.section>

      {/* Top performers */}
      <motion.section {...fade} aria-label="Top performers">
        <div className="section-head"><h2>Top performers</h2><DemoBadge /></div>
        <div className="grid lg:grid-cols-2 gap-10">
          <div>
            <h3 className="display font-semibold text-lg mb-1">Most runs · T20I demo</h3>
            {topScorers.map((p, i) => (
              <div key={p.id} className="rule-row flex items-center gap-3">
                <span className="rank-num">{i + 1}</span>
                <span className="avatar" aria-hidden="true">{initials(p.name)}</span>
                <span className="flex-1 min-w-0">
                  <Link className="title-link block truncate" to={`/player/${p.id}`}>{p.name}</Link>
                  <span className="muted text-xs">{teamById(p.teamId)?.name} · {p.role}</span>
                </span>
                <strong className="display text-lg">{p.stats.T20I.runs}</strong>
                <StarButton active={favPlayers.includes(p.id)} label={p.name} onClick={() => toggleFav('players', p.id, p.name)} />
              </div>
            ))}
          </div>
          <div>
            <h3 className="display font-semibold text-lg mb-1">Most wickets · T20I demo</h3>
            {topWickets.map((p, i) => (
              <div key={p.id} className="rule-row flex items-center gap-3">
                <span className="rank-num">{i + 1}</span>
                <span className="avatar" aria-hidden="true">{initials(p.name)}</span>
                <span className="flex-1 min-w-0">
                  <Link className="title-link block truncate" to={`/player/${p.id}`}>{p.name}</Link>
                  <span className="muted text-xs">{teamById(p.teamId)?.name} · {p.role}</span>
                </span>
                <strong className="display text-lg">{p.stats.T20I.wickets}</strong>
                <StarButton active={favPlayers.includes(p.id)} label={p.name} onClick={() => toggleFav('players', p.id, p.name)} />
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-x-8 gap-y-3 mt-8">
          {DEMO_TEAMS.map((t) => (
            <span key={t.id} className="flex items-center gap-2.5">
              <TeamBadge teamId={t.id} size={34} />
              <Link className="title-link text-sm" to={`/team/${t.id}`}>{t.name}</Link>
              <StarButton active={favTeams.includes(t.id)} label={t.name} onClick={() => toggleFav('teams', t.id, t.name)} />
            </span>
          ))}
        </div>
      </motion.section>

      {/* Videos */}
      <motion.section {...fade} aria-label="Cricket videos">
        <div className="section-head">
          <h2>Videos</h2>
          <Link className="font-semibold no-underline inline-flex items-center gap-1" to="/videos">All videos <ArrowRight size={16} /></Link>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {DEMO_VIDEOS.slice(0, 3).map((v, i) => (
            <Link key={v.id} to="/videos" className="no-underline block" style={{ color: 'var(--text)' }}>
              <div className="photo-frame" style={{ height: 200 }}>
                <img src={photoFor(i + 3, 900)} alt="" className="photo" loading="lazy" />
                <div className="photo-shade" />
                <span className="absolute bottom-3 left-3 inline-flex items-center gap-2 text-sm font-bold" style={{ color: '#f5f7fa' }}>
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-full" style={{ background: '#b7f34a', color: '#131a05' }}>
                    <Play size={16} fill="currentColor" />
                  </span>
                  {v.duration} · Demo
                </span>
              </div>
              <h3 className="display text-lg font-bold leading-snug mt-3">{v.title}</h3>
              <p className="muted text-sm mt-1">{v.category} · sample clip listing</p>
            </Link>
          ))}
        </div>
      </motion.section>

      {/* Play along */}
      <motion.section {...fade} className="grid lg:grid-cols-2 gap-6 items-start" aria-label="Play along">
        <div className="grid gap-6">
          <PredictionPanel />
          <div className="card grid gap-3 justify-items-start">
            <h2 className="display text-2xl font-bold flex items-center gap-2"><Sparkles size={22} style={{ color: 'var(--lime)' }} /> Ask the Match</h2>
            <p className="muted">“Who is the top scorer?” “What is the required rate?” Answers computed from stored balls — and honest refusals for anything else.</p>
            <div className="flex gap-3 flex-wrap">
              <Link className="btn btn-primary" to="/ask">Ask a question</Link>
              <Link className="btn btn-ghost" to="/fanzone"><MessageCircle size={16} /> Fan zone</Link>
              <Link className="btn btn-ghost" to="/predictions"><Trophy size={16} /> Predict the over</Link>
            </div>
          </div>
        </div>
        <LeaderboardPanel limit={5} />
      </motion.section>
    </div>
  );
}
