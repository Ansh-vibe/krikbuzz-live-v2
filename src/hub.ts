import type { Server } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import type { Store } from './store.js';
import type { MatchEngine } from './engine.js';

/**
 * WebSocket fan-out with reconnect replay.
 * Client connects to /ws?matchId=demo&since=<lastSeqSeen>. The server first
 * replays every stored ball with seq > since, in order, then streams live
 * balls. Because the engine persists before broadcasting, replay + live is
 * gap-free; clients dedupe by seq for at-least-once safety.
 */
export function attachHub(server: Server, store: Store, engine: MatchEngine) {
  const wss = new WebSocketServer({ noServer: true });
  const clients = new Set<WebSocket>();

  const broadcast = (payload: unknown) => {
    const msg = JSON.stringify(payload);
    for (const ws of clients) {
      if (ws.readyState === WebSocket.OPEN) ws.send(msg);
    }
  };

  engine.onEvent = (e) => {
    if (e.type === 'ball') broadcast({ type: 'ball', ...e.ball, scoreboard: e.scoreboard });
    else if (e.type === 'commentary') broadcast(e);
    else broadcast(e);
  };

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname !== '/ws') { socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, (ws) => { void onConnect(ws, url); });
  });

  async function onConnect(ws: WebSocket, url: URL) {
    const matchId = url.searchParams.get('matchId') ?? 'demo';
    const since = Math.max(0, Number(url.searchParams.get('since') ?? 0) || 0);
    clients.add(ws);
    ws.on('close', () => clients.delete(ws));
    ws.on('error', () => clients.delete(ws));
    try {
      const snap = engine.snapshot();
      if (snap && matchId === snap.id) {
        ws.send(JSON.stringify({ type: 'snapshot', snapshot: snap }));
      }
      const missed = matchId === 'demo' ? engine.ballsSince(since, 1000) : [];
      for (const ball of missed) {
        if (ws.readyState !== WebSocket.OPEN) break;
        ws.send(JSON.stringify({ type: 'ball', ...ball, replay: true }));
      }
    } catch {
      /* client can reconnect with its last seq */
    }
  }

  return { broadcast, clientCount: () => clients.size, close: () => wss.close() };
}
