import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from '../lib/types';
import type { Ball, ChatMessage, LeaderboardEntry, Prediction, Snapshot, User } from '../lib/types';

export type Transport = 'connecting' | 'websocket' | 'polling' | 'offline';

interface AppState {
  snapshot: Snapshot | null;
  balls: Ball[];
  chat: ChatMessage[];
  leaderboard: LeaderboardEntry[];
  myPredictions: Prediction[];
  loading: boolean;
  loadError: string | null;
  transport: Transport;
  lastUpdated: Date | null;
  online: boolean;
  user: User | null;
  token: string | null;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  favTeams: string[]; favPlayers: string[]; favMatches: string[];
  toggleFav: (kind: 'teams' | 'players' | 'matches', id: string, label: string) => void;
  reminders: string[];
  toggleReminder: (id: string, label: string) => void;
  notifPrefs: { wickets: boolean; milestones: boolean; matchStart: boolean };
  setNotifPref: (k: keyof AppState['notifPrefs'], v: boolean) => void;
  toasts: { id: number; text: string }[];
  toast: (text: string) => void;
  login: (token: string, user: User) => void;
  logout: () => void;
  refreshLeaderboard: () => Promise<void>;
  refreshPredictions: () => Promise<void>;
  refreshChat: () => Promise<void>;
  reload: () => Promise<void>;
}

const Ctx = createContext<AppState | null>(null);
export const useApp = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside provider');
  return v;
};

const load = <T,>(key: string, fallback: T): T => {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; }
  catch { return fallback; }
};
const save = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [balls, setBalls] = useState<Ball[]>([]);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [myPredictions, setMyPredictions] = useState<Prediction[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [transport, setTransport] = useState<Transport>('connecting');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [online, setOnline] = useState(navigator.onLine);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('kb_token'));
  const [user, setUser] = useState<User | null>(() => load<User | null>('kb_user', null));
  const [theme, setTheme] = useState<'light' | 'dark'>(() => load('kb_theme', 'light'));
  const [favTeams, setFavTeams] = useState<string[]>(() => load('kb_fav_teams', []));
  const [favPlayers, setFavPlayers] = useState<string[]>(() => load('kb_fav_players', []));
  const [favMatches, setFavMatches] = useState<string[]>(() => load('kb_fav_matches', []));
  const [reminders, setReminders] = useState<string[]>(() => load('kb_reminders', []));
  const [notifPrefs, setNotifPrefs] = useState(() => load('kb_notif_prefs', { wickets: true, milestones: true, matchStart: false }));
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);

  const tokenRef = useRef(token); tokenRef.current = token;
  const lastSeqRef = useRef(0);
  const cycleRef = useRef<number | null>(null);

  const toast = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3400);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    save('kb_theme', theme);
  }, [theme]);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  const mergeBalls = useCallback((incoming: Ball[], cycle: number) => {
    setBalls((prev) => {
      const base = cycleRef.current !== null && cycle !== cycleRef.current
        ? prev.filter((b) => b.cycle === cycle) : prev;
      const bySeq = new Map<number, Ball>();
      for (const b of base) bySeq.set(b.seq, b);
      for (const b of incoming) if (b.cycle === cycle) bySeq.set(b.seq, { ...bySeq.get(b.seq), ...b });
      return [...bySeq.values()].sort((a, b) => a.seq - b.seq);
    });
    cycleRef.current = cycle;
  }, []);

  const applySnapshot = useCallback((snap: Snapshot) => {
    setSnapshot(snap);
    lastSeqRef.current = Math.max(lastSeqRef.current, snap.lastSeq);
    mergeBalls(snap.recentBalls ?? [], snap.cycle);
    setLastUpdated(new Date());
    save('kb_last_snapshot', snap);
  }, [mergeBalls]);

  const refreshLeaderboard = useCallback(async () => {
    try {
      const d = await api<{ leaderboard: LeaderboardEntry[] }>('/api/matches/demo/leaderboard');
      setLeaderboard(d.leaderboard ?? []);
    } catch { /* keep last known */ }
  }, []);
  const refreshPredictions = useCallback(async () => {
    if (!tokenRef.current) { setMyPredictions([]); return; }
    try {
      const d = await api<{ predictions: Prediction[] }>('/api/matches/demo/predictions/me', undefined, tokenRef.current);
      setMyPredictions(d.predictions ?? []);
    } catch { /* keep last known */ }
  }, []);
  const refreshChat = useCallback(async () => {
    try {
      const d = await api<{ messages: ChatMessage[] }>('/api/matches/demo/chat');
      setChat(d.messages ?? []);
    } catch { /* best effort */ }
  }, []);

  const reload = useCallback(async () => {
    setLoading(true); setLoadError(null);
    try {
      const snap = await api<Snapshot>('/api/matches/demo');
      applySnapshot(snap);
      // Full current-cycle ball history for charts/scorecard.
      const since = Math.max(0, snap.lastSeq - 1000);
      const d = await api<{ balls: Ball[] }>(`/api/matches/demo/balls?since=${since}`);
      mergeBalls(d.balls ?? [], snap.cycle);
    } catch {
      const cached = load<Snapshot | null>('kb_last_snapshot', null);
      if (cached) { applySnapshot(cached); setTransport('offline'); }
      else setLoadError('Could not load the live match. Check your connection and retry.');
    }
    void refreshChat(); void refreshLeaderboard(); void refreshPredictions();
    setLoading(false);
  }, [applySnapshot, mergeBalls, refreshChat, refreshLeaderboard, refreshPredictions]);

  useEffect(() => { void reload(); }, [reload]);

  /* Validate stored session once. */
  useEffect(() => {
    if (!token) return;
    api<{ user: User }>('/api/auth/me', undefined, token)
      .then((d) => { if (d.user) { setUser(d.user); save('kb_user', d.user); } })
      .catch((err: Error & { status?: number }) => {
        if (err.status === 401 || err.status === 403) {
          setToken(null); setUser(null);
          localStorage.removeItem('kb_token'); localStorage.removeItem('kb_user');
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Live transport: try WebSocket first (persistent mode); on failure fall
     back to polling balls?since every 2s (Vercel serverless mode). The
     header labels which transport is actually in use — honest by design. */
  useEffect(() => {
    let closed = false;
    let ws: WebSocket | null = null;
    let pollTimer: number | null = null;
    let wsAttempts = 0;
    let pollDelay = 2000;

    const startPolling = () => {
      if (closed || pollTimer !== null) return;
      setTransport(navigator.onLine ? 'polling' : 'offline');
      const poll = async () => {
        if (closed) return;
        try {
          const snap = await api<Snapshot>('/api/matches/demo');
          applySnapshot(snap);
          if (snap.lastSeq > lastSeqRef.current) lastSeqRef.current = snap.lastSeq;
          setTransport('polling');
          pollDelay = 2000;
        } catch {
          setTransport(navigator.onLine ? 'polling' : 'offline');
          pollDelay = Math.min(pollDelay * 1.6, 12000); // backoff on failure
        }
        pollTimer = window.setTimeout(poll, pollDelay);
      };
      pollTimer = window.setTimeout(poll, 600);
    };

    const connectWs = () => {
      if (closed) return;
      wsAttempts += 1;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      try {
        ws = new WebSocket(`${proto}//${window.location.host}/ws?matchId=demo&since=${lastSeqRef.current}`);
      } catch { startPolling(); return; }
      const openTimer = window.setTimeout(() => {
        if (ws && ws.readyState !== WebSocket.OPEN) { try { ws.close(); } catch { /* noop */ } }
      }, 3500);
      ws.onopen = () => { window.clearTimeout(openTimer); setTransport('websocket'); };
      ws.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try { msg = JSON.parse(String(event.data)) as Record<string, unknown>; } catch { return; }
        if (msg.type === 'snapshot' && msg.snapshot) applySnapshot(msg.snapshot as Snapshot);
        else if (msg.type === 'ball') {
          const ball = msg as unknown as Ball & { scoreboard?: Snapshot['scoreboard'] };
          lastSeqRef.current = Math.max(lastSeqRef.current, ball.seq);
          mergeBalls([ball], ball.cycle);
          setLastUpdated(new Date());
          if (ball.scoreboard) {
            setSnapshot((prev) => prev ? {
              ...prev, cycle: ball.scoreboard!.cycle, innings: ball.scoreboard!.innings,
              target: ball.scoreboard!.target, lastSeq: Math.max(prev.lastSeq, ball.seq),
              scoreboard: ball.scoreboard!,
            } : prev);
          }
          if (ball.isWicket && notifPrefs.wickets) toast(`Wicket! ${ball.bowler} dismisses ${ball.batter}`);
        } else if (msg.type === 'commentary') {
          setBalls((prev) => prev.map((b) => b.seq === msg.seq
            ? { ...b, commentary: msg.commentary as string, commentarySource: 'llm' } : b));
        } else if (msg.type === 'chat') {
          const m = msg.message as ChatMessage;
          setChat((prev) => prev.some((x) => x.id === m.id) ? prev : [...prev, m]);
        } else if (msg.type === 'leaderboard') {
          void refreshLeaderboard(); void refreshPredictions();
        }
      };
      ws.onclose = () => {
        window.clearTimeout(openTimer);
        if (closed) return;
        if (wsAttempts < 2) window.setTimeout(connectWs, 1200);
        else startPolling();
      };
      ws.onerror = () => { try { ws?.close(); } catch { /* noop */ } };
    };

    connectWs();
    // Chat/leaderboard freshness in polling mode.
    const aux = window.setInterval(() => { void refreshChat(); void refreshLeaderboard(); }, 15000);
    return () => {
      closed = true;
      window.clearInterval(aux);
      if (pollTimer) window.clearTimeout(pollTimer);
      try { ws?.close(); } catch { /* noop */ }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = useCallback((t: string, u: User) => {
    setToken(t); tokenRef.current = t; setUser(u);
    localStorage.setItem('kb_token', t); save('kb_user', u);
    void refreshPredictions();
  }, [refreshPredictions]);
  const logout = useCallback(() => {
    setToken(null); tokenRef.current = null; setUser(null); setMyPredictions([]);
    localStorage.removeItem('kb_token'); localStorage.removeItem('kb_user');
    toast('Logged out');
  }, [toast]);

  const toggleFav = useCallback((kind: 'teams' | 'players' | 'matches', id: string, label: string) => {
    const setter = kind === 'teams' ? setFavTeams : kind === 'players' ? setFavPlayers : setFavMatches;
    setter((prev) => {
      const has = prev.includes(id);
      const next = has ? prev.filter((x) => x !== id) : [...prev, id];
      save(`kb_fav_${kind}`, next);
      toast(has ? `${label} removed from favourites` : `${label} added to favourites`);
      return next;
    });
  }, [toast]);

  const toggleReminder = useCallback((id: string, label: string) => {
    setReminders((prev) => {
      const has = prev.includes(id);
      const next = has ? prev.filter((x) => x !== id) : [...prev, id];
      save('kb_reminders', next);
      toast(has ? `Reminder off for ${label}` : `Reminder set for ${label} (stored on this device)`);
      return next;
    });
  }, [toast]);

  const value = useMemo<AppState>(() => ({
    snapshot, balls, chat, leaderboard, myPredictions, loading, loadError,
    transport, lastUpdated, online, user, token, theme,
    toggleTheme: () => setTheme((t) => (t === 'light' ? 'dark' : 'light')),
    favTeams, favPlayers, favMatches, toggleFav, reminders, toggleReminder,
    notifPrefs,
    setNotifPref: (k, v) => setNotifPrefs((p) => { const n = { ...p, [k]: v }; save('kb_notif_prefs', n); return n; }),
    toasts, toast, login, logout, refreshLeaderboard, refreshPredictions, refreshChat, reload,
  }), [snapshot, balls, chat, leaderboard, myPredictions, loading, loadError, transport,
    lastUpdated, online, user, token, theme, favTeams, favPlayers, favMatches, toggleFav,
    reminders, toggleReminder, notifPrefs, toasts, toast, login, logout,
    refreshLeaderboard, refreshPredictions, refreshChat, reload]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
