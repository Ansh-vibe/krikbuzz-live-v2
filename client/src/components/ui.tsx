import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BellRing, Star } from 'lucide-react';
import { DEMO_POLLS, teamById } from '../data/demo';
import type { DemoFixture } from '../data/demo';
import { useApp } from '../context/AppContext';

export function DemoBadge({ text = 'Demo data' }: { text?: string }) {
  return <span className="demo-badge" title="Illustrative sample content, not real cricket data">{text}</span>;
}

export function PageHead({ eyebrow, title, sub, demo }: { eyebrow: string; title: string; sub: string; demo?: boolean }) {
  return (
    <div className="mb-9 max-w-3xl border-t-2 pt-5" style={{ borderColor: 'var(--text)' }}>
      <p className="eyebrow">{eyebrow} {demo && <DemoBadge />}</p>
      <h1 className="display mt-2 text-4xl md:text-[3.2rem] font-bold leading-[1.04]">{title}</h1>
      <p className="muted mt-2 text-[1.02rem]">{sub}</p>
    </div>
  );
}

export function StarButton({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" className={active ? 'star-btn star-on' : 'star-btn'} aria-pressed={active}
      aria-label={active ? `Remove ${label} from favourites` : `Add ${label} to favourites`}
      onClick={(e) => { e.stopPropagation(); onClick(); }}>
      <Star size={20} fill={active ? 'currentColor' : 'none'} />
    </button>
  );
}

export function TeamBadge({ teamId, size = 40 }: { teamId: string; size?: number }) {
  const t = teamById(teamId);
  if (!t) return null;
  return (
    <span className="team-badge" aria-hidden="true"
      style={{ width: size, height: size, background: t.colors[0] }}>
      {t.short}
    </span>
  );
}

export function SkeletonCard() {
  return (
    <section className="card grid gap-4 max-w-xl mx-auto mt-10" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-7 w-1/2" /><div className="skeleton h-16 w-4/5" /><div className="skeleton h-4 w-full" />
      <p className="muted">Loading the live match…</p>
    </section>
  );
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return (
    <section className="card grid gap-3 justify-items-start max-w-xl mx-auto mt-8">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="muted">{text}</p>
      {action}
    </section>
  );
}

export function FixtureList({ title, items, empty }: { title: string; items: DemoFixture[]; empty: string }) {
  const { reminders, toggleReminder } = useApp();
  return (
    <section className="card" aria-label={title}>
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <h2 className="text-xl font-semibold">{title}</h2><DemoBadge />
      </div>
      {items.length === 0 ? <p className="empty">{empty}</p> : (
        <ul className="grid gap-3">
          {items.map((f) => (
            <li key={f.id} className="rounded-2xl border p-4 grid gap-2" style={{ borderColor: 'var(--border)', background: 'var(--bg-soft)' }}>
              <div className="flex items-center gap-3 flex-wrap">
                <TeamBadge teamId={f.home} size={34} />
                <strong>{teamById(f.home)?.name} vs {teamById(f.away)?.name}</strong>
                <TeamBadge teamId={f.away} size={34} />
              </div>
              <p className="muted text-sm">{f.series} · {f.format} · {f.venue}<br />{f.when}</p>
              {f.result && <p><strong>{f.result}</strong><br /><span className="muted text-sm">{f.scoreLine}</span></p>}
              {f.status === 'upcoming' && (
                <button type="button" className="btn btn-ghost justify-self-start" aria-pressed={reminders.includes(f.id)}
                  onClick={() => toggleReminder(f.id, `${teamById(f.home)?.short} vs ${teamById(f.away)?.short}`)}>
                  {reminders.includes(f.id) ? <BellRing size={16} /> : <Bell size={16} />}
                  {reminders.includes(f.id) ? 'Reminder on (this device)' : 'Remind me'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Polls() {
  const { toast } = useApp();
  const [votes, setVotes] = useState<Record<string, number>>(() => {
    try { return JSON.parse(localStorage.getItem('kb_polls') ?? '{}') as Record<string, number>; }
    catch { return {}; }
  });
  const vote = (pollId: string, idx: number) => {
    const next = { ...votes, [pollId]: idx };
    setVotes(next);
    try { localStorage.setItem('kb_polls', JSON.stringify(next)); } catch { /* noop */ }
    toast('Vote counted (stored on this device)');
  };
  return (
    <section className="card" aria-label="Fan polls">
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <h2 className="text-xl font-semibold">Fan polls</h2><DemoBadge text="Demo votes" />
      </div>
      <div className="grid gap-6">
        {DEMO_POLLS.map((poll) => {
          const mine = votes[poll.id];
          const counts = poll.base.map((b, i) => b + (mine === i ? 1 : 0));
          const total = counts.reduce((s, c) => s + c, 0);
          return (
            <div key={poll.id}>
              <h3 className="font-semibold mb-3">{poll.question}</h3>
              <div className="grid gap-2">
                {poll.options.map((opt, i) => {
                  const pct = Math.round((counts[i] / total) * 100);
                  return mine === undefined ? (
                    <button key={opt} type="button" className="btn btn-ghost justify-start" onClick={() => vote(poll.id, i)}>{opt}</button>
                  ) : (
                    <div key={opt} className="relative rounded-full border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
                      <div className="absolute inset-y-0 left-0" style={{ width: `${pct}%`, background: mine === i ? 'var(--lime)' : 'var(--sky-soft)' }} />
                      <div className="relative flex justify-between px-4 py-2 text-sm font-medium">
                        <span>{opt}{mine === i ? ' ✓' : ''}</span><span>{pct}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="muted text-xs mt-2">{total.toLocaleString()} demo votes{mine !== undefined ? ' · your vote is saved on this device' : ''}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function ShareButton({ label }: { label: string }) {
  const { toast } = useApp();
  return (
    <button type="button" className="btn btn-ghost" onClick={() => {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(window.location.href)
          .then(() => toast(`${label} link copied`))
          .catch(() => toast('Copy failed — copy the address bar link'));
      } else toast('Copy the address bar link to share');
    }}>Copy {label.toLowerCase()} link</button>
  );
}

export function PlayerLink({ id, name }: { id: string; name: string }) {
  return <Link className="title-link" to={`/player/${id}`}>{name}</Link>;
}
