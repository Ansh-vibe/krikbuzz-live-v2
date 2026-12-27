import { useMemo, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell, Home, Menu, Moon, Radio, Search, Sun, Trophy, User as UserIcon, X, Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEMO_NEWS, DEMO_PLAYERS, DEMO_TEAMS, teamById } from '../data/demo';
import { fmtRate } from '../lib/types';

export const NAV = [
  { to: '/', label: 'Home' },
  { to: '/live', label: 'Live Scores' },
  { to: '/schedule', label: 'Schedule' },
  { to: '/results', label: 'Results' },
  { to: '/news', label: 'News' },
  { to: '/series', label: 'Series' },
  { to: '/teams', label: 'Teams' },
  { to: '/players', label: 'Players' },
  { to: '/rankings', label: 'Rankings' },
  { to: '/videos', label: 'Videos' },
  { to: '/points', label: 'Points Table' },
  { to: '/predictions', label: 'Predictions' },
  { to: '/fanzone', label: 'Fan Zone' },
  { to: '/ask', label: 'Ask AI' },
  { to: '/fantasy', label: 'Fantasy' },
];

function SearchBox({ onDone }: { onDone?: () => void }) {
  const navigate = useNavigate();
  const { snapshot } = useApp();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const suggestions = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    const out: { label: string; sub: string; to: string }[] = [];
    if (snapshot && `${snapshot.homeTeam} ${snapshot.awayTeam}`.toLowerCase().includes(s)) {
      out.push({ label: `${snapshot.homeTeam} vs ${snapshot.awayTeam}`, sub: 'Live demo match', to: '/match/demo' });
    }
    for (const t of DEMO_TEAMS) if (t.name.toLowerCase().includes(s)) out.push({ label: t.name, sub: 'Team · demo', to: `/team/${t.id}` });
    for (const p of DEMO_PLAYERS) if (p.name.toLowerCase().includes(s)) out.push({ label: p.name, sub: `${teamById(p.teamId)?.name} · ${p.role}`, to: `/player/${p.id}` });
    for (const a of DEMO_NEWS) if (a.title.toLowerCase().includes(s)) out.push({ label: a.title, sub: `News · ${a.category}`, to: `/news/${a.slug}` });
    return out.slice(0, 7);
  }, [q, snapshot]);
  const go = (to: string) => { setOpen(false); setQ(''); onDone?.(); navigate(to); };
  return (
    <div className="relative flex-1 min-w-0 max-w-md">
      <div className="flex items-center gap-2 rounded-full border px-4 py-2" style={{ borderColor: 'var(--border)', background: 'var(--bg-soft)' }}>
        <Search size={17} aria-hidden="true" />
        <input className="bg-transparent outline-none flex-1 min-w-0 text-sm" type="search" value={q}
          placeholder="Search players, teams, news…" aria-label="Search Krikbuzz Live"
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => { if (e.key === 'Enter' && q.trim()) go(`/search?q=${encodeURIComponent(q.trim())}`); if (e.key === 'Escape') setOpen(false); }} />
      </div>
      {open && suggestions.length > 0 && (
        <ul className="absolute left-0 right-0 top-full mt-2 rounded-2xl border shadow-xl overflow-hidden z-50"
          style={{ background: 'var(--card)', borderColor: 'var(--border)' }} role="listbox" aria-label="Search suggestions">
          {suggestions.map((s) => (
            <li key={s.to + s.label}>
              <button type="button" className="w-full text-left px-4 py-2.5 hover:opacity-80" onClick={() => go(s.to)}>
                <span className="font-medium text-sm block truncate">{s.label}</span>
                <span className="muted text-xs">{s.sub}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Notifications() {
  const { reminders, notifPrefs, setNotifPref, toast } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className="relative" ref={ref}>
      <button type="button" className="btn btn-ghost !px-3" aria-label="Notifications" aria-expanded={open}
        onClick={() => setOpen((o) => !o)}>
        <Bell size={18} />
        {reminders.length > 0 && (
          <span className="absolute -top-1 -right-1 text-[10px] font-bold rounded-full px-1.5 py-0.5"
            style={{ background: 'var(--yellow)', color: '#231a00' }}>{reminders.length}</span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 max-w-[90vw] card !p-5 z-50 grid gap-3">
          <h2 className="font-semibold">Notifications</h2>
          <p className="muted text-sm">
            {reminders.length ? `${reminders.length} match reminder(s) stored on this device.` : 'No match reminders yet — set one from Schedule.'}
          </p>
          {(['wickets', 'milestones', 'matchStart'] as const).map((k) => (
            <label key={k} className="flex items-center justify-between gap-3 text-sm font-medium">
              {k === 'wickets' ? 'Wicket alerts (in-app)' : k === 'milestones' ? 'Milestone alerts (in-app)' : 'Match start reminders'}
              <input type="checkbox" checked={notifPrefs[k]} className="w-5 h-5 accent-green-700"
                onChange={(e) => { setNotifPref(k, e.target.checked); toast('Notification preference saved on this device'); }} />
            </label>
          ))}
          <p className="muted text-xs">Honest note: there is no push-notification backend yet — preferences and reminders live in this browser only.</p>
          <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Close</button>
        </div>
      )}
    </div>
  );
}

export default function Header() {
  const { snapshot, transport, user, logout, theme, toggleTheme, online } = useApp();
  const [drawer, setDrawer] = useState(false);
  const sb = snapshot?.scoreboard;
  const transportLabel = !online ? 'Offline'
    : transport === 'websocket' ? 'Live (WebSocket)'
    : transport === 'polling' ? 'Live (polling)'
    : transport === 'offline' ? 'Offline' : 'Connecting';

  return (
    <>
      <header className="sticky top-0 z-40 border-b backdrop-blur-xl"
        style={{ background: 'color-mix(in srgb, var(--bg-soft) 88%, transparent)', borderColor: 'var(--border)' }}>
        <div className="max-w-7xl mx-auto px-4 pt-3 pb-2 flex items-center gap-3 flex-wrap">
          <button type="button" className="btn btn-ghost !px-3 lg:hidden" aria-label="Open menu" onClick={() => setDrawer(true)}>
            <Menu size={19} />
          </button>
          <Link to="/" className="flex items-center gap-2.5 no-underline" style={{ color: 'var(--text)' }} aria-label="Krikbuzz Live home">
            <img src="/icon.svg" alt="" width="38" height="38" className="rounded-xl" />
            <span>
              <span className="block font-bold text-lg leading-tight">Krikbuzz <span style={{ color: 'var(--green)' }}>Live</span></span>
              <span className="hidden sm:block text-xs muted leading-tight">Every ball. Every run. Every moment.</span>
            </span>
          </Link>
          <div className="hidden md:flex flex-1 justify-center px-2"><SearchBox /></div>
          <div className="flex items-center gap-2 ml-auto">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold rounded-full px-3 py-1.5"
              style={{ background: transport === 'offline' || !online ? 'var(--red-soft)' : 'var(--lime-soft)', color: 'var(--green-dark)' }}
              role="status" aria-label={`Connection: ${transportLabel}`}>
              <Radio size={13} /> {transportLabel}
            </span>
            <button type="button" className="btn btn-ghost !px-3" onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}>
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <Notifications />
            {user ? (
              <>
                <span className="hidden md:inline-flex items-center gap-1.5 text-sm font-semibold rounded-full px-3 py-1.5"
                  style={{ background: 'var(--sky-soft)' }} title={user.email}>
                  <UserIcon size={15} /> {user.name}{user.role === 'admin' ? ' · Admin' : ''}
                </span>
                {user.role === 'admin' && <Link className="btn btn-navy !py-2" to="/admin">Admin</Link>}
                <button type="button" className="btn btn-ghost !py-2" onClick={logout}>Log out</button>
              </>
            ) : (
              <>
                <Link className="btn btn-ghost !py-2" to="/login">Log in</Link>
                <Link className="btn btn-primary !py-2" to="/login?mode=signup">Sign up</Link>
              </>
            )}
          </div>
          <div className="md:hidden w-full"><SearchBox /></div>
        </div>
        <nav className="max-w-7xl mx-auto px-4 pb-2.5 hidden lg:flex gap-1 overflow-x-auto no-scrollbar" aria-label="Main navigation">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'}
              className={({ isActive }) => `whitespace-nowrap text-sm font-medium px-3.5 py-2 rounded-full no-underline transition-all ${isActive ? 'text-white' : ''}`}
              style={({ isActive }) => isActive
                ? { background: 'var(--navy)', color: '#fff' }
                : { color: 'var(--muted)' }}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        {sb && snapshot && (
          <Link to="/match/demo" className="block border-t no-underline" style={{ borderColor: 'var(--border)', background: 'var(--navy)', color: '#fff' }}
            aria-label="Open live demo match centre">
            <div className="max-w-7xl mx-auto px-4 py-2 flex items-center justify-center gap-3 flex-wrap text-sm">
              <span className="live-badge"><span className="live-dot" /> Live demo</span>
              <strong>{sb.battingTeam}</strong>
              <span className="font-bold text-base" style={{ color: 'var(--yellow)' }}>{sb.runs}/{sb.wickets}</span>
              <span className="opacity-80">({sb.overs} ov) · RR {fmtRate(sb.runRate)}{sb.target !== null && <> · Target {sb.target}</>}</span>
              <span className="font-semibold hidden sm:inline">Match centre →</span>
            </div>
          </Link>
        )}
      </header>

      {drawer && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/45" onClick={() => setDrawer(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-72 max-w-[85vw] p-5 overflow-y-auto grid content-start gap-1"
            style={{ background: 'var(--card)' }}>
            <div className="flex items-center justify-between mb-3">
              <strong className="text-lg">Krikbuzz <span style={{ color: 'var(--green)' }}>Live</span></strong>
              <button type="button" className="btn btn-ghost !px-3" aria-label="Close menu" onClick={() => setDrawer(false)}><X size={18} /></button>
            </div>
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === '/'} onClick={() => setDrawer(false)}
                className="px-4 py-2.5 rounded-full font-medium no-underline"
                style={({ isActive }) => isActive ? { background: 'var(--navy)', color: '#fff' } : { color: 'var(--text)' }}>
                {n.label}
              </NavLink>
            ))}
            <NavLink to="/about" onClick={() => setDrawer(false)} className="px-4 py-2.5 rounded-full font-medium no-underline" style={{ color: 'var(--text)' }}>About</NavLink>
            {user?.role === 'admin' && (
              <NavLink to="/admin" onClick={() => setDrawer(false)} className="px-4 py-2.5 rounded-full font-medium no-underline" style={{ color: 'var(--text)' }}>Admin dashboard</NavLink>
            )}
          </aside>
        </div>
      )}

      <nav className="fixed left-3 right-3 bottom-3 z-40 lg:hidden flex gap-1 p-1.5 rounded-full border shadow-2xl backdrop-blur-xl"
        style={{ background: 'color-mix(in srgb, var(--card) 92%, transparent)', borderColor: 'var(--border)' }}
        aria-label="Quick navigation">
        {[
          { to: '/', label: 'Home', Icon: Home },
          { to: '/live', label: 'Live', Icon: Zap },
          { to: '/predictions', label: 'Predict', Icon: Trophy },
          { to: '/fanzone', label: 'Fans', Icon: Bell },
          { to: '/ask', label: 'Ask AI', Icon: Search },
        ].map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} end={to === '/'}
            className="flex-1 text-center text-xs font-semibold py-2 rounded-full no-underline grid justify-items-center gap-0.5"
            style={({ isActive }) => isActive ? { background: 'var(--navy)', color: '#fff' } : { color: 'var(--muted)' }}>
            <Icon size={16} />{label}
          </NavLink>
        ))}
      </nav>
    </>
  );
}
