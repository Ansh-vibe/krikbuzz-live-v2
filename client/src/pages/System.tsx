import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Activity, Database, Gauge, Play, ShieldCheck, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DemoBadge, EmptyState, PageHead } from '../components/ui';
import { api } from '../lib/types';

/* ------------------------------------------------------------------ Auth */

export function AuthPage() {
  const [params] = useSearchParams();
  const [mode, setMode] = useState<'login' | 'signup'>(params.get('mode') === 'signup' ? 'signup' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { login, user, toast } = useApp();
  const navigate = useNavigate();

  if (user) {
    return (
      <EmptyState title={`You're logged in as ${user.name}`}
        text={`${user.email} · role: ${user.role}. Predictions, chat and favourites are ready.`}
        action={<Link className="btn btn-primary" to="/match/demo">Go to the live match</Link>} />
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const path = mode === 'signup' ? '/api/auth/signup' : '/api/auth/login';
      const payload = mode === 'signup'
        ? { email: email.trim(), password, name: name.trim() }
        : { email: email.trim(), password };
      const data = await api<{ token: string; user: { id: string; email: string; name: string; role: string } }>(
        path, { method: 'POST', body: JSON.stringify(payload) });
      login(data.token, data.user);
      toast(mode === 'signup' ? 'Account created — welcome to Krikbuzz Live' : 'Welcome back');
      navigate('/match/demo');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
    } finally { setBusy(false); }
  };

  return (
    <div className="max-w-md mx-auto">
      <PageHead eyebrow="Account" title={mode === 'login' ? 'Welcome back' : 'Join Krikbuzz Live'}
        sub="Predict overs, chat with fans and star your teams. Passwords are hashed; sessions are JWTs." />
      <section className="card grid gap-4">
        <div className="grid grid-cols-2 gap-1.5 rounded-full p-1.5" style={{ background: 'var(--bg)' }} role="group" aria-label="Login or sign up">
          {(['login', 'signup'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
              className="rounded-full py-2.5 font-semibold transition-all"
              style={mode === m ? { background: 'var(--navy)', color: '#fff' } : { color: 'var(--muted)' }}>
              {m === 'login' ? 'Log in' : 'Sign up'}
            </button>
          ))}
        </div>
        <form className="grid gap-3" onSubmit={(e) => void submit(e)}>
          {mode === 'signup' && (
            <>
              <label className="font-semibold text-sm" htmlFor="auth-name">Name</label>
              <input id="auth-name" className="input !rounded-2xl" type="text" value={name} required
                onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Your name" />
            </>
          )}
          <label className="font-semibold text-sm" htmlFor="auth-email">Email</label>
          <input id="auth-email" className="input !rounded-2xl" type="email" value={email} required
            onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" />
          <label className="font-semibold text-sm" htmlFor="auth-password">Password</label>
          <input id="auth-password" className="input !rounded-2xl" type="password" value={password} required
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} placeholder="Your password" />
          {error && <p className="msg msg-err !mt-0" role="alert">{error}</p>}
          <button type="submit" className="btn btn-primary btn-block mt-1" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
          </button>
        </form>
        <div className="rounded-2xl p-4 grid gap-3" style={{ background: 'var(--lime-soft)' }}>
          <p className="muted text-sm leading-relaxed">Just exploring? Demo fan <strong>fan@krikbuzz.live</strong> / <strong>Fan@12345</strong>
            {' '}· demo admin <strong>admin@krikbuzz.live</strong> / <strong>Admin@12345</strong> (change in production).</p>
          <div className="flex gap-2 flex-wrap">
            <button type="button" className="btn btn-ghost" onClick={() => { setMode('login'); setEmail('fan@krikbuzz.live'); setPassword('Fan@12345'); setError(null); }}>
              Fill demo fan
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => { setMode('login'); setEmail('admin@krikbuzz.live'); setPassword('Admin@12345'); setError(null); }}>
              Fill demo admin
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ----------------------------------------------------------------- Admin */

interface Health { status: string; storage: string; dataMode: string; wsClients: number; transport: string }

export function Admin() {
  const { user, token, snapshot, leaderboard, chat, toast, refreshLeaderboard } = useApp();
  const [health, setHealth] = useState<Health | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [simMsg, setSimMsg] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [drafts, setDrafts] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('kb_admin_drafts') ?? '[]') as string[]; } catch { return []; }
  });

  const checkHealth = async () => {
    try {
      setHealth(await api<Health>('/api/health'));
      setHealthError(null);
    } catch {
      setHealthError('Health check failed — API unreachable.');
    }
  };
  useEffect(() => { void checkHealth(); void refreshLeaderboard(); }, [refreshLeaderboard]);

  if (!user || user.role !== 'admin') {
    return (
      <EmptyState title="Admin dashboard"
        text={user ? 'This area needs the admin role. Log in with the demo admin account to explore it.'
          : 'Log in with an admin account to open the dashboard.'}
        action={<Link className="btn btn-primary" to="/login">Go to login</Link>} />
    );
  }

  const simulate = async () => {
    setSimMsg(null);
    try {
      const d = await api<{ ball: { seq: number } }>('/api/matches/demo/simulate', { method: 'POST' }, token);
      setSimMsg(`Simulated ball #${d.ball.seq} immediately (persistent mode).`);
      toast('Ball simulated');
    } catch (err) {
      setSimMsg(err instanceof Error ? err.message : 'Simulate failed.');
    }
  };

  const addDraft = () => {
    const t = draftTitle.trim();
    if (!t) return;
    const next = [t, ...drafts].slice(0, 10);
    setDrafts(next);
    try { localStorage.setItem('kb_admin_drafts', JSON.stringify(next)); } catch { /* noop */ }
    setDraftTitle('');
    toast('Demo draft saved locally');
  };

  const cards = [
    { Icon: Activity, label: 'API health', value: health ? health.status.toUpperCase() : '…', sub: health?.transport ?? '' },
    { Icon: Database, label: 'Storage mode', value: health?.storage ?? '…', sub: health?.storage === 'postgres' ? 'Prisma + PostgreSQL' : 'In-memory (resets on cold start)' },
    { Icon: Gauge, label: 'Data mode', value: health?.dataMode ?? '…', sub: health?.dataMode === 'licensed' ? 'CRICKET_API_KEY set' : 'Simulated demo engine' },
    { Icon: Users, label: 'Leaderboard size', value: String(leaderboard.length), sub: `${chat.length} chat messages loaded` },
    { Icon: Play, label: 'Demo ball sequence', value: snapshot ? `#${snapshot.lastSeq}` : '…', sub: snapshot ? `Cycle ${snapshot.cycle} · innings ${snapshot.innings}` : '' },
    { Icon: ShieldCheck, label: 'WS clients (this instance)', value: String(health?.wsClients ?? 0), sub: '0 on Vercel — polling transport' },
  ];

  return (
    <>
      <PageHead eyebrow="Admin" title="Admin dashboard"
        sub="Real API telemetry where available, honest labels everywhere else. Protected route — fans never see this page." />
      {healthError && <p className="msg msg-err mb-5" role="alert">{healthError}</p>}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-6">
        {cards.map(({ Icon, label, value, sub }) => (
          <div key={label} className="card !p-5 grid gap-1.5">
            <p className="muted text-sm flex items-center gap-2"><Icon size={16} /> {label}</p>
            <strong className="text-2xl">{value}</strong>
            <p className="muted text-xs">{sub}</p>
          </div>
        ))}
      </div>
      <div className="grid md:grid-cols-2 gap-5 items-start">
        <section className="card grid gap-3 justify-items-start" aria-label="Demo score controls">
          <h2 className="text-xl font-semibold">Demo score controls</h2>
          <p className="muted">In persistent (self-host) mode, simulate reveals the next deterministic ball immediately.
            On Vercel the engine is wall-clock deterministic across instances, so simulate honestly returns 501 —
            balls still advance every 2.5 seconds on their own.</p>
          <div className="flex gap-3 flex-wrap">
            <button type="button" className="btn btn-primary" onClick={() => void simulate()}>Simulate next ball</button>
            <button type="button" className="btn btn-ghost" onClick={() => void checkHealth()}>Re-check API health</button>
          </div>
          {simMsg && <p className="msg !mt-0" style={{ background: 'var(--bg-soft)', color: 'var(--text)' }} role="status">{simMsg}</p>}
          {health && (
            <pre className="text-xs rounded-2xl p-4 overflow-x-auto w-full" style={{ background: 'var(--bg-soft)' }}>
              {JSON.stringify(health, null, 2)}
            </pre>
          )}
        </section>
        <section className="card grid gap-3" aria-label="Content management">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h2 className="text-xl font-semibold">Content management</h2><DemoBadge text="Local demo" />
          </div>
          <p className="muted text-sm">News/team/player management UI shell. Drafts save to this browser only —
            a production CMS writes through the API to Postgres.</p>
          <div className="flex gap-2 flex-wrap">
            <input className="input flex-1 min-w-52" type="text" value={draftTitle} placeholder="Draft article headline…"
              aria-label="Draft article headline" onChange={(e) => setDraftTitle(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') addDraft(); }} />
            <button type="button" className="btn btn-primary" onClick={addDraft} disabled={!draftTitle.trim()}>Save draft</button>
          </div>
          {drafts.length === 0 ? <p className="empty">No local drafts yet.</p> : (
            <ul className="grid gap-2">
              {drafts.map((d) => (
                <li key={d} className="flex justify-between gap-3 rounded-2xl border px-4 py-2.5"
                  style={{ borderColor: 'var(--border)', background: 'var(--bg-soft)' }}>
                  <span className="truncate">{d}</span><DemoBadge text="Draft" />
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-3 flex-wrap mt-1">
            <Link className="btn btn-ghost" to="/news">View newsroom</Link>
            <Link className="btn btn-ghost" to="/teams">Manage teams (demo)</Link>
            <Link className="btn btn-ghost" to="/players">Manage players (demo)</Link>
          </div>
        </section>
      </div>
    </>
  );
}

/* ----------------------------------------------------------------- About */

const FAQS = [
  { q: 'Is this a real match?', a: 'No. The demo match is simulated deterministically from wall-clock time — one ball every 2.5 seconds from a fixed epoch, looping through T20 games forever. Every visitor and every server instance computes the identical score. Static pages (news, rankings, players) are labelled demo data.' },
  { q: 'How do predictions score?', a: 'Before an over starts you pick a runs bucket. Exact bucket earns 10 points, the neighbouring bucket earns 3, anything else 0. One prediction per fan per over, locked the moment the over begins. Settlement is derived from the deterministic ball sequence, so it agrees everywhere.' },
  { q: 'Can the AI make up numbers?', a: 'Ask the Match computes facts from stored balls first and answers only from those facts. Questions the data cannot answer get an honest refusal. AI commentary lines are checked for invented numbers before they replace the template line.' },
  { q: 'What happens if my connection drops?', a: 'The client remembers the last ball sequence it saw. On reconnect it requests balls after that seq — over WebSocket in persistent mode, or by polling on Vercel — and merges by seq, so nothing is lost or duplicated.' },
  { q: 'Is chat moderated?', a: 'Yes. Every message passes a moderation check before it is stored or broadcast (HTTP 422 on abuse), and a 5-per-10-seconds rate limit keeps the room readable.' },
  { q: 'Why does it say "Live (polling)" sometimes?', a: 'Honest transport labelling. Self-hosted, balls stream over WebSockets. On Vercel serverless there is no persistent socket server, so the client polls the deterministic ball endpoint every ~2 seconds instead. Same engine, same scores.' },
];

export function About() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="grid gap-8">
      <PageHead eyebrow="About" title="Built like a real product"
        sub="One deterministic engine, two transports, honest AI. Here is what runs under the hood." />
      <section className="grid md:grid-cols-3 gap-5" aria-label="How it works">
        {[
          ['1', 'Deterministic balls', 'Ball seq is a pure function of time; outcomes come from a PRNG seeded by seq. Every instance agrees — serverless included.'],
          ['2', 'Replay-safe realtime', 'WebSocket fan-out when self-hosted, polling fallback on Vercel. Clients resume from their last seq and dedupe.'],
          ['3', 'Grounded AI', 'Commentary and answers are built from computed facts, checked, and labelled when a template writes them.'],
        ].map(([n, title, text]) => (
          <div key={n} className="card grid gap-2.5 content-start">
            <span className="w-11 h-11 rounded-2xl text-white font-bold text-lg inline-flex items-center justify-center" style={{ background: 'var(--green)' }}>{n}</span>
            <strong className="text-lg">{title}</strong>
            <p className="muted">{text}</p>
          </div>
        ))}
      </section>
      <div className="grid md:grid-cols-2 gap-5 items-start">
        <section className="card" aria-label="Tech stack">
          <h2 className="text-xl font-semibold mb-3">Tech stack</h2>
          <ul className="grid gap-2.5 muted leading-relaxed">
            <li><strong style={{ color: 'var(--text)' }}>Client.</strong> React + TypeScript + Vite + Tailwind CSS + Framer Motion + React Router + Lucide icons, installable PWA.</li>
            <li><strong style={{ color: 'var(--text)' }}>Server.</strong> Node + Express + TypeScript + ws WebSockets, same-origin API.</li>
            <li><strong style={{ color: 'var(--text)' }}>Data.</strong> PostgreSQL via Prisma when DATABASE_URL is set; honest in-memory demo mode otherwise.</li>
            <li><strong style={{ color: 'var(--text)' }}>AI.</strong> Groq → Gemini → deterministic template. Works with zero keys.</li>
            <li><strong style={{ color: 'var(--text)' }}>Deploy.</strong> Vercel (serverless + polling) or any persistent Node host (true WebSockets).</li>
          </ul>
        </section>
        <section className="card" aria-label="Honest limitations">
          <h2 className="text-xl font-semibold mb-3">Honest limitations</h2>
          <ul className="grid gap-2.5 muted leading-relaxed">
            <li><strong style={{ color: 'var(--text)' }}>Simulated data.</strong> Demo match and labelled demo datasets — no real feed until a licensed API key is configured.</li>
            <li><strong style={{ color: 'var(--text)' }}>Serverless storage.</strong> Without DATABASE_URL, users/predictions/chat reset on cold starts.</li>
            <li><strong style={{ color: 'var(--text)' }}>No push notifications.</strong> Reminders and preferences are local to your browser.</li>
            <li><strong style={{ color: 'var(--text)' }}>Fantasy is informational.</strong> No gambling, paid contests or prizes.</li>
          </ul>
        </section>
      </div>
      <section aria-label="Frequently asked questions">
        <h2 className="text-2xl font-semibold mb-5">Frequently asked questions</h2>
        <div className="grid gap-3">
          {FAQS.map((f, i) => (
            <div key={f.q} className="card !p-0 overflow-hidden">
              <button type="button" className="w-full flex justify-between items-center gap-4 text-left px-6 py-4.5 font-semibold py-4"
                aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                {f.q}<span aria-hidden="true" className="text-xl" style={{ color: 'var(--green)' }}>{open === i ? '−' : '+'}</span>
              </button>
              {open === i && <p className="px-6 pb-5 muted leading-relaxed">{f.a}</p>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function NotFound() {
  return (
    <EmptyState title="Page not found"
      text="That route does not exist on Krikbuzz Live. The match, however, is still live."
      action={<Link className="btn btn-primary" to="/">Back home</Link>} />
  );
}
