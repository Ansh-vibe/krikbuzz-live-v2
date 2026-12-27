import { createServer } from 'node:http';
import { buildApp } from './bootstrap.js';
import { attachHub } from './hub.js';
import { cricketApiStatus } from './cricketApi.js';

/** Persistent/self-host mode: Express + WebSocket hub + engine ticker. */
let broadcast: (payload: unknown) => void = () => {};
let clientCount = () => 0;
const { app, store, engine } = await buildApp({
  broadcast: (p) => broadcast(p),
  clientCount: () => clientCount(),
});
const server = createServer(app);
const hub = attachHub(server, store, engine);
broadcast = hub.broadcast;
clientCount = hub.clientCount;

const port = Number(process.env.PORT || 3000);
if (process.env.SIMULATOR_ENABLED !== 'false') engine.start();

server.listen(port, () => {
  console.log(`Krikbuzz Live v2 (persistent mode) on http://localhost:${port}`);
  console.log(`storage=${store.mode} dataMode=${cricketApiStatus().mode} transport=websocket+polling`);
  console.log('Demo logins: fan@krikbuzz.live / Fan@12345 · admin@krikbuzz.live / Admin@12345');
});
