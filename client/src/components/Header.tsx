import { useEffect, useMemo, useRef, useState } from 'react';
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

function SearchBox({ onDone, autoFocus = false }: { onDone?: () => void; autoFocus?: boolean }) {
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
    <div className="relative flex-1 min-w-0">
      <div className="flex items-center gap-2.5 border px-4 py-3" style={{ borderColor: 'var(--border)', background: 'var(--surface)', borderRadius: 8 }}>
        <Search size={18} aria-hidden="true" />
        <input autoFocus={autoFocus} className="bg-transparent outline-none flex-1 min-w-0 text-base" type="search" value={q}
          placeholder="Search players, teams, series, news…" aria-label="Search Krikbuzz Live"
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => { if (e.key === 'Enter' && q.trim()) go(`/search?q=${encodeURIComponent(q.trim())}`); if (e.key === 'Escape') { setOpen(false); onDone?.(); } }} />
      </div>
      {open && suggestions.length > 0 && (
        <ul className="absolute left-0 right-0 top-full mt-2 border shadow-2xl overflow-hidden z-50"
          style={{ background: 'var(--card)', borderColor: 'var(--border)', borderRadius: 8 }} role="listbox" aria-label="Search suggestions">
          {suggestions.map((s) => (
            <li key={s.to + s.label} className="border-b last:border-b-0" style={{ borderColor: 'var(--border)' }}>
              <button type="button" className="w-full text-left px-4 py-3 hover:opacity-80" onClick={() => go(s.to)}>
                <span className="font-medium text-sm block truncate">{s.label}</span>
                <span className="muted text-xs uppercase tracking-wider">{s.sub}</span>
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
      <button type="button" className="btn btn-ghost !px-2.5 !border-0 relative" aria-label="Notifications" aria-expanded={open}
        onClick={() => setOpen((o) => !o)}>
        <Bell size={19} />
        {reminders.length > 0 && (
          <span className="absolute -top-1 -right-1 text-[10px] font-bold px-1.5 py-0.5"
            style={{ background: 'var(--yellow)', color: '#231a00', borderRadius: 4 }}>{reminders.length}</span>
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
              <input type="checkbox" checked={notifPrefs[k]} className="w-5 h-5 accent-lime-400"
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
  const [searchOpen, setSearchOpen] = useState(false);
  const sb = snapshot?.scoreboard;
  const transportLabel = !online ? 'Offline'
    : transport === 'websocket' ? 'Live (WebSocket)'
    : transport === 'polling' ? 'Live (polling)'
    : transport === 'offline' ? 'Offline' : 'Connecting';
  const breaking = DEMO_NEWS[0];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearchOpen(true); }
      if (e.key === 'Escape') { setSearchOpen(false); setDrawer(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      {/* Announcement strip */}
      <div className="text-sm" style={{ background: '#b7f34a', color: '#131a05' }}>
        <div className="max-w-7xl mx-auto px-4 py-1.5 flex items-center gap-3 overflow-hidden whitespace-nowrap">
          <span className="font-extrabold uppercase tracking-widest text-[11px] shrink-0">Breaking</span>
          {breaking && (
            <Link to={`/news/${breaking.slug}`} className="font-semibold truncate no-underline" style={{ color: '#131a05' }}>
              {breaking.title}
            </Link>
          )}
          <span className="ml-auto hidden md:inline font-semibold shrink-0">Demo data · simulated live match</span>
        </div>
      </div>

      <header className="sticky top-0 z-40 border-b"
        style={{ background: 'color-mix(in srgb, var(--bg) 94%, transparent)', borderColor: 'var(--border)', backdropFilter: 'blur(14px)' }}>
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-3">
          <button type="button" className="btn btn-ghost !px-2.5 !border-0 lg:hidden" aria-label="Open menu" onClick={() => setDrawer(true)}>
            <Menu size={20} />
          </button>
          <Link to="/" className="flex items-baseline gap-2 no-underline shrink-0" style={{ color: 'var(--text)' }} aria-label="Krikbuzz Live home">
            <span className="display font-bold text-xl sm:text-[1.45rem] leading-none tracking-tight whitespace-nowrap">
              KRIKBUZZ<span style={{ color: 'var(--lime)' }}>.</span>
            </span>
            <span className="hidden sm:inline text-[11px] font-extrabold uppercase tracking-[.22em]" style={{ color: 'var(--red)' }}>Live</span>
          </Link>
          <div className="flex items-center gap-1 ml-auto">
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5"
              style={{ color: transport === 'offline' || !online ? 'var(--red)' : 'var(--green)' }}
              role="status" aria-label={`Connection: ${transportLabel}`}>
              <Radio size={13} /> {transportLabel}
            </span>
            <button type="button" className="btn btn-ghost !px-2.5 !border-0" aria-label="Search (Ctrl+K)" onClick={() => setSearchOpen(true)}>
              <Search size={19} />
            </button>
            <button type="button" className="btn btn-ghost !px-2.5 !border-0" onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}>
              {theme === 'light' ? <Moon size={19} /> : <Sun size={19} />}
            </button>
            <Notifications />
            {user ? (
              <>
                <span className="hidden md:inline-flex items-center gap-1.5 text-sm font-semibold px-2 py-1.5" title={user.email}>
                  <UserIcon size={15} /> {user.name}{user.role === 'admin' ? ' · Admin' : ''}
                </span>
                {user.role === 'admin' && <Link className="btn btn-navy !py-2 hidden sm:inline-flex" to="/admin">Admin</Link>}
                <button type="button" className="btn btn-ghost !py-2" onClick={logout}>Log out</button>
              </>
            ) : (
              <>
                <Link className="btn btn-ghost !py-2 !border-0 whitespace-nowrap" to="/login">Log in</Link>
                <Link className="btn btn-primary !py-2 whitespace-nowrap hidden sm:inline-flex" to="/login?mode=signup">Sign up</Link>
              </>
            )}
          </div>
        </div>
        <nav className="max-w-7xl mx-auto px-4 hidden lg:flex gap-6 overflow-x-auto no-scrollbar" aria-label="Main navigation">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'}
              className="whitespace-nowrap text-[13px] font-semibold uppercase tracking-wide py-2.5 no-underline border-b-2 transition-colors"
              style={({ isActive }) => isActive
                ? { color: 'var(--text)', borderColor: 'var(--lime)' }
                : { color: 'var(--muted)', borderColor: 'transparent' }}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        {sb && snapshot && (
          <Link to="/match/demo" className="block border-t no-underline" style={{ borderColor: 'var(--border)', background: 'var(--bg-soft)', color: 'var(--text)' }}
            aria-label="Open live demo match centre">
            <div className="max-w-7xl mx-auto px-4 py-2 flex items-center gap-3 flex-wrap text-sm">
              <span className="live-badge"><span className="live-dot" /> Live demo</span>
              <strong className="display">{sb.battingTeam}</strong>
              <span className="score-xl text-2xl" style={{ color: 'var(--lime)' }}>{sb.runs}/{sb.wickets}</span>
              <span className="muted">({sb.overs} ov) · RR {fmtRate(sb.runRate)}{sb.target !== null && <> · Target {sb.target} · RRR {fmtRate(sb.requiredRunRate)}</>}</span>
              <span className="font-semibold ml-auto hidden sm:inline" style={{ color: 'var(--green)' }}>Match centre →</span>
            </div>
          </Link>
        )}
      </header>

      {searchOpen && (
        <div className="fixed inset-0 z-[60] p-4 pt-[10vh]" role="dialog" aria-modal="true" aria-label="Search">
          <div className="absolute inset-0 bg-black/70" onClick={() => setSearchOpen(false)} />
          <div className="relative max-w-2xl mx-auto card !p-5 grid gap-4" style={{ background: 'var(--bg-soft)' }}>
            <div className="flex items-center justify-between">
              <p className="eyebrow">Search Krikbuzz Live</p>
              <button type="button" className="btn btn-ghost !px-2.5 !border-0" aria-label="Close search" onClick={() => setSearchOpen(false)}><X size={19} /></button>
            </div>
            <SearchBox autoFocus onDone={() => setSearchOpen(false)} />
            <p className="muted text-xs">Players, teams, series and news. Demo dataset, labelled as such. Press Esc to close.</p>
          </div>
        </div>
      )}

      {drawer && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/60" onClick={() => setDrawer(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-80 max-w-[88vw] p-5 overflow-y-auto grid content-start"
            style={{ background: 'var(--bg-soft)' }}>
            <div className="flex items-center justify-between mb-4">
              <strong className="display text-xl">KRIKBUZZ<span style={{ color: 'var(--lime)' }}>.</span> <span className="text-[11px] uppercase tracking-[.22em]" style={{ color: 'var(--red)' }}>Live</span></strong>
              <button type="button" className="btn btn-ghost !px-2.5 !border-0" aria-label="Close menu" onClick={() => setDrawer(false)}><X size={19} /></button>
            </div>
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === '/'} onClick={() => setDrawer(false)}
                className="display px-2 py-3 text-lg font-semibold no-underline border-b"
                style={({ isActive }) => isActive
                  ? { color: 'var(--lime)', borderColor: 'var(--border)' }
                  : { color: 'var(--text)', borderColor: 'var(--border)' }}>
                {n.label}
              </NavLink>
            ))}
            <NavLink to="/about" onClick={() => setDrawer(false)} className="display px-2 py-3 text-lg font-semibold no-underline border-b" style={{ color: 'var(--text)', borderColor: 'var(--border)' }}>About</NavLink>
            {user?.role === 'admin' && (
              <NavLink to="/admin" onClick={() => setDrawer(false)} className="display px-2 py-3 text-lg font-semibold no-underline border-b" style={{ color: 'var(--text)', borderColor: 'var(--border)' }}>Admin dashboard</NavLink>
            )}
          </aside>
        </div>
      )}

      <nav className="fixed left-0 right-0 bottom-0 z-40 lg:hidden flex border-t"
        style={{ background: 'color-mix(in srgb, var(--bg-soft) 96%, transparent)', borderColor: 'var(--border)', backdropFilter: 'blur(14px)', paddingBottom: 'env(safe-area-inset-bottom)' }}
        aria-label="Quick navigation">
        {[
          { to: '/', label: 'Home', Icon: Home },
          { to: '/live', label: 'Live', Icon: Zap },
          { to: '/predictions', label: 'Predict', Icon: Trophy },
          { to: '/fanzone', label: 'Fans', Icon: Bell },
          { to: '/ask', label: 'Ask AI', Icon: Search },
        ].map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} end={to === '/'}
            className="flex-1 text-center text-[11px] font-semibold uppercase tracking-wide py-2.5 no-underline grid justify-items-center gap-0.5 border-t-2 -mt-px"
            style={({ isActive }) => isActive
              ? { color: 'var(--lime)', borderColor: 'var(--lime)' }
              : { color: 'var(--muted)', borderColor: 'transparent' }}>
            <Icon size={17} />{label}
          </NavLink>
        ))}
      </nav>
    </>
  );
}
