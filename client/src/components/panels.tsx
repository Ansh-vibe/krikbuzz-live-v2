import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mic, Send, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api, ballClass, ballLabel, ballSummary, fmtRate, initials } from '../lib/types';
import type { Ball, Bucket } from '../lib/types';
import { StarButton } from './ui';

export function ScoreCard({ compact = false }: { compact?: boolean }) {
  const { snapshot, favMatches, toggleFav, lastUpdated } = useApp();
  if (!snapshot) return null;
  const sb = snapshot.scoreboard;
  const runsNeeded = sb.target !== null ? Math.max(0, sb.target - sb.runs) : null;
  return (
    <section className="card" aria-label="Live scoreboard" style={{ padding: compact ? 20 : 28 }}>
      <div className="flex justify-between items-start gap-3 flex-wrap">
        <div>
          <p className="eyebrow">Innings {sb.innings} · Simulated demo match</p>
          <h2 className="text-xl font-semibold mt-1">{snapshot.homeTeam} vs {snapshot.awayTeam}</h2>
        </div>
        <div className="flex items-center gap-2">
          <StarButton active={favMatches.includes('demo')} label="live demo match"
            onClick={() => toggleFav('matches', 'demo', 'Live demo match')} />
          <span className="live-badge"><span className="live-dot" /> Live</span>
        </div>
      </div>
      <p className="font-semibold mt-5" style={{ color: 'var(--green-dark)' }}>{sb.battingTeam} batting</p>
      <p className="font-bold leading-tight" style={{ fontSize: compact ? '2.6rem' : '3.6rem' }}>
        {sb.runs}<span className="muted font-semibold">/{sb.wickets}</span>
        <span className="muted font-medium text-lg ml-3">({sb.overs} overs)</span>
      </p>
      <p className="muted">vs {sb.bowlingTeam} bowling</p>
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-5">
        {[
          ['Run rate', fmtRate(sb.runRate)],
          ...(sb.target !== null ? [['Target', String(sb.target)], ['Required rate', fmtRate(sb.requiredRunRate)], ['Runs needed', String(runsNeeded)]] : []),
          ['Status', snapshot.status],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl border p-3.5" style={{ borderColor: 'var(--border)', background: 'var(--bg-soft)' }}>
            <dt className="text-[11px] uppercase tracking-widest muted font-semibold">{k}</dt>
            <dd className="text-xl font-bold mt-1 capitalize">{v}</dd>
          </div>
        ))}
      </dl>
      {sb.innings1 && (
        <p className="rounded-2xl px-4 py-3 mb-4" style={{ background: 'var(--lime-soft)' }}>
          First innings: <strong>{sb.innings1.runs}/{sb.innings1.wickets}</strong> ({sb.innings1.overs} overs)
        </p>
      )}
      <h3 className="font-semibold text-sm mb-2">This over</h3>
      {sb.thisOver.length ? (
        <ul className="flex gap-2 flex-wrap" aria-label="Balls in the current over">
          {sb.thisOver.map((b) => <li key={b.seq} className={ballClass(b)} title={ballSummary(b)}>{ballLabel(b)}</li>)}
        </ul>
      ) : <p className="muted text-sm">New over about to start</p>}
      {lastUpdated && <p className="muted text-xs mt-4">Last updated {lastUpdated.toLocaleTimeString()} · ball #{snapshot.lastSeq}</p>}
    </section>
  );
}

export function FeedList({ items }: { items: Ball[] }) {
  if (!items.length) return <p className="empty">No balls yet. The first delivery will appear here live.</p>;
  return (
    <ol className="grid gap-2.5 max-h-[640px] overflow-y-auto pr-1">
      {items.map((b) => (
        <li key={b.seq} className="flex gap-3.5 items-start rounded-2xl border p-4"
          style={{
            borderColor: 'var(--border)',
            background: b.isWicket ? 'var(--amber-soft)' : 'var(--bg-soft)',
          }}>
          <span className={ballClass(b)} aria-hidden="true">{ballLabel(b)}</span>
          <div className="min-w-0">
            <p className="text-sm leading-relaxed">
              <strong>Over {b.over} · ball {b.ballInOver}</strong> {b.bowler} to {b.batter} · {ballSummary(b)}
              {b.commentarySource && (
                <span className="ml-2 text-[10px] font-bold uppercase tracking-wider rounded-full px-2 py-0.5"
                  style={b.commentarySource === 'llm'
                    ? { background: 'var(--sky-soft)', color: 'var(--navy-2)' }
                    : { background: 'var(--border)', color: 'var(--muted)' }}>
                  {b.commentarySource === 'llm' ? 'AI commentary' : 'Match desk'}
                </span>
              )}
            </p>
            {b.commentary
              ? <p className="muted text-sm mt-1">{b.commentary}</p>
              : <p className="muted text-sm mt-1">Commentary incoming…</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

const BUCKETS: { value: Bucket; label: string; hint: string }[] = [
  { value: '0-5', label: '0–5 runs', hint: 'Tight over' },
  { value: '6-10', label: '6–10 runs', hint: 'Steady over' },
  { value: '11+', label: '11+ runs', hint: 'Big over' },
];

export function PredictionPanel() {
  const { snapshot, user, token, myPredictions, refreshPredictions, refreshLeaderboard, toast } = useApp();
  const [bucket, setBucket] = useState<Bucket | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const target = snapshot?.scoreboard.predictionTarget ?? null;
  const existing = useMemo(() => {
    if (!target || !snapshot) return null;
    return myPredictions.find((p) => p.cycle === snapshot.cycle && p.innings === target.innings && p.over === target.over) ?? null;
  }, [myPredictions, target, snapshot]);
  const myPoints = myPredictions.reduce((s, p) => s + (p.awardedPoints ?? 0), 0);

  const submit = async () => {
    if (!target || !bucket || !token) return;
    setBusy(true); setMsg(null);
    try {
      await api('/api/matches/demo/predictions', {
        method: 'POST',
        body: JSON.stringify({ innings: target.innings, over: target.over, bucket }),
      }, token);
      setMsg({ kind: 'ok', text: 'Prediction locked in. Good luck!' });
      toast('Prediction locked in');
      await refreshPredictions(); void refreshLeaderboard();
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Could not save your prediction.' });
      void refreshPredictions();
    } finally { setBusy(false); }
  };

  return (
    <section className="card" aria-label="Predict the over">
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <h2 className="text-xl font-semibold">Predict the over</h2>
        {user && <span className="rounded-full px-3 py-1 text-sm font-bold text-white" style={{ background: 'var(--green)' }}>{myPoints} pts</span>}
      </div>
      {target ? (
        <>
          <p className="muted">How many runs in innings {target.innings}, over {target.over}? Exact bucket earns 10 points, the neighbouring bucket earns 3.</p>
          {existing ? (
            <div className="rounded-2xl border p-4 mt-4 grid gap-1" style={{ background: 'var(--lime-soft)', borderColor: 'var(--border)' }} role="status">
              <p><strong>{existing.awardedPoints !== null ? 'Settled' : 'Locked in'}:</strong> {existing.bucket} runs
                {existing.awardedPoints !== null && <> · +{existing.awardedPoints} points</>}</p>
              <p className="muted text-sm">Status: {existing.status}. Watch the over unfold live.</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3 my-4" role="group" aria-label="Choose a runs bucket">
                {BUCKETS.map((b) => (
                  <button key={b.value} type="button" aria-pressed={bucket === b.value} onClick={() => setBucket(b.value)}
                    className="rounded-2xl border-2 p-4 grid gap-1 transition-all hover:-translate-y-0.5"
                    style={bucket === b.value
                      ? { background: 'var(--lime-soft)', borderColor: 'var(--green)' }
                      : { background: 'var(--bg-soft)', borderColor: 'var(--border)' }}>
                    <strong>{b.label}</strong><span className="muted text-xs">{b.hint}</span>
                  </button>
                ))}
              </div>
              {user ? (
                <button type="button" className="btn btn-primary btn-block" disabled={!bucket || busy} onClick={() => void submit()}>
                  {busy ? 'Locking in…' : bucket ? `Lock in ${bucket} runs` : 'Pick a bucket first'}
                </button>
              ) : (
                <Link className="btn btn-primary btn-block" to="/login">Log in to predict</Link>
              )}
            </>
          )}
          {msg && <p className={msg.kind === 'ok' ? 'msg msg-ok' : 'msg msg-err'} role="status">{msg.text}</p>}
        </>
      ) : <p className="empty">No prediction open right now. The next over to call will appear here.</p>}
    </section>
  );
}

export function LeaderboardPanel({ limit }: { limit?: number }) {
  const { leaderboard, user } = useApp();
  const rows = limit ? leaderboard.slice(0, limit) : leaderboard;
  return (
    <section className="card" aria-label="Leaderboard">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-xl font-semibold">Leaderboard</h2><span className="chip-tag">Live</span>
      </div>
      {rows.length === 0 ? <p className="empty">No predictions scored yet. Be the first name on the board.</p> : (
        <ol className="grid gap-2">
          {rows.map((e) => (
            <li key={e.userId} className="flex items-center gap-3 rounded-2xl border px-4 py-3"
              style={{
                borderColor: 'var(--border)',
                background: user && e.userId === user.id ? 'var(--lime-soft)' : 'var(--bg-soft)',
              }}>
              <span className="w-8 h-8 rounded-full border font-bold inline-flex items-center justify-center text-sm flex-none"
                style={e.rank === 1 ? { background: 'var(--yellow)', borderColor: 'var(--yellow)' } : { background: 'var(--card)', borderColor: 'var(--border)' }}>
                {e.rank}
              </span>
              <span className="avatar" aria-hidden="true">{initials(e.name)}</span>
              <span className="font-semibold flex-1 min-w-0 truncate">{e.name}</span>
              <span className="muted text-sm hidden sm:inline">{e.correct}/{e.predictions} correct</span>
              <strong>{e.points} pts</strong>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function ChatPanel() {
  const { chat, user, token, refreshChat, toast } = useApp();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || !token) return;
    setBusy(true); setMsg(null);
    try {
      await api('/api/matches/demo/chat', { method: 'POST', body: JSON.stringify({ text: t }) }, token);
      setText('');
      await refreshChat();
    } catch (err) {
      const status = (err as Error & { status?: number }).status;
      const serverMsg = err instanceof Error ? err.message : '';
      setMsg(status === 429 ? serverMsg || 'Slow down — max 5 messages per 10 seconds.'
        : status === 422 ? serverMsg || 'That message was blocked by moderation. Please rephrase.'
        : serverMsg || 'Message failed to send. Try again.');
    } finally { setBusy(false); }
  };

  return (
    <section className="card" aria-label="Fan chat">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-xl font-semibold">Fan chat</h2>
        <span className="muted text-sm">{chat.length} messages · moderated</span>
      </div>
      <div ref={scrollRef} className="max-h-[420px] overflow-y-auto pr-1 mb-4" tabIndex={0} aria-label="Chat messages">
        {chat.length === 0 ? <p className="empty">No messages yet. Start the conversation.</p> : (
          <ul className="grid gap-3.5">
            {chat.map((m) => (
              <li key={m.id} className="flex gap-3 items-start">
                <span className="avatar" aria-hidden="true">{initials(m.user?.name ?? 'Fan')}</span>
                <div className="min-w-0">
                  <p className="text-sm"><strong>{m.user?.name ?? 'Fan'}</strong>
                    <span className="muted"> {new Date(m.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span></p>
                  <p className="leading-relaxed break-words">{m.text}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {msg && <p className="msg msg-err !mt-0 mb-3" role="alert">{msg}</p>}
      {user ? (
        <form className="flex gap-2 flex-wrap" onSubmit={(e) => void submit(e)}>
          <label className="visually-hidden" htmlFor="chat-input">Message</label>
          <input id="chat-input" className="input flex-1 basis-full sm:basis-auto" type="text" value={text}
            onChange={(e) => setText(e.target.value)} placeholder="Cheer, debate, predict…" maxLength={500} autoComplete="off" />
          <button type="submit" className="btn btn-primary" disabled={busy || !text.trim()}>
            <Send size={16} /> {busy ? 'Sending…' : 'Send'}
          </button>
        </form>
      ) : (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="muted">Log in to join the fan chat.</p>
          <Link className="btn btn-primary" to="/login">Log in to chat</Link>
        </div>
      )}
      <p className="muted text-xs mt-3">Abuse is blocked before publishing (HTTP 422) · rate limit 5 messages / 10s.
        <button type="button" className="title-link ml-1" onClick={() => toast('House rules: cheer loud, stay kind')}>House rules</button></p>
    </section>
  );
}

const SAMPLE_QUESTIONS = [
  'Who is on top right now?', 'What is the required run rate?',
  'Summarise the last over', 'How many wickets have fallen?',
];

export function AskPanel() {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const speechCtor = useMemo(() => {
    const w = window as unknown as Record<string, unknown>;
    return (w.SpeechRecognition ?? w.webkitSpeechRecognition) as
      (new () => {
        lang: string; interimResults: boolean; start: () => void;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onend: (() => void) | null; onerror: (() => void) | null;
      }) | undefined;
  }, []);

  const ask = async (raw: string) => {
    const q = raw.trim();
    if (!q || busy) return;
    setQuestion(q); setBusy(true); setError(null);
    try {
      const d = await api<{ answer: string }>('/api/matches/demo/ask', {
        method: 'POST', body: JSON.stringify({ question: q }),
      });
      setAnswer(d.answer);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not get an answer. Try again.');
    } finally { setBusy(false); }
  };

  const listen = () => {
    if (!speechCtor || listening) return;
    try {
      const rec = new speechCtor();
      rec.lang = 'en-IN'; rec.interimResults = false;
      rec.onresult = (e) => { const t = e.results[0]?.[0]?.transcript ?? ''; if (t) void ask(t); };
      rec.onend = () => setListening(false);
      rec.onerror = () => setListening(false);
      setListening(true); rec.start();
    } catch { setListening(false); }
  };

  return (
    <section className="card" aria-label="Ask the Match">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-xl font-semibold flex items-center gap-2"><Sparkles size={20} /> Ask the Match</h2>
        <span className="chip-tag">Grounded AI</span>
      </div>
      <p className="muted">Answers come only from stored match data — never invented. No login needed.</p>
      <div className="flex gap-2 flex-wrap my-4">
        {SAMPLE_QUESTIONS.map((q) => (
          <button key={q} type="button" className="filter-chip" disabled={busy} onClick={() => void ask(q)}>{q}</button>
        ))}
      </div>
      <form className="flex gap-2 flex-wrap" onSubmit={(e) => { e.preventDefault(); void ask(question); }}>
        <label className="visually-hidden" htmlFor="ask-input">Your question about the match</label>
        <input id="ask-input" className="input flex-1 basis-full sm:basis-auto" type="text" value={question}
          onChange={(e) => setQuestion(e.target.value)} placeholder="Who is winning right now?" maxLength={300} autoComplete="off" />
        {speechCtor && (
          <button type="button" className="btn btn-ghost" onClick={listen} aria-pressed={listening}
            aria-label={listening ? 'Listening, speak your question' : 'Ask by voice'}>
            <Mic size={16} /> {listening ? 'Listening…' : 'Voice'}
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={busy || !question.trim()}>{busy ? 'Thinking…' : 'Ask'}</button>
      </form>
      {error && <p className="msg msg-err" role="alert">{error}</p>}
      {answer && (
        <div className="mt-4 rounded-2xl p-4 leading-relaxed" style={{ background: 'var(--sky-soft)' }} role="status">
          <p className="text-[11px] font-bold uppercase tracking-widest mb-1" style={{ color: 'var(--navy-2)' }}>Answer from match data</p>
          <p>{answer}</p>
        </div>
      )}
    </section>
  );
}
