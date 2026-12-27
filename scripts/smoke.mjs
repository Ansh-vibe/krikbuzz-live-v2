/* Smoke checks against a running server: BASE_URL=http://localhost:3000 npm run smoke */
const base = process.env.BASE_URL || 'http://localhost:3000';
let pass = 0, fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); ok ? pass++ : fail++; };
const j = async (path, init) => { const r = await fetch(base + path, init); return { status: r.status, body: await r.json().catch(() => ({})) }; };

const health = await j('/api/health');
check('health', health.status === 200 && health.body.status === 'ok', JSON.stringify(health.body));
const snap1 = await j('/api/matches/demo');
check('snapshot', snap1.status === 200 && snap1.body.id === 'demo', `seq=${snap1.body.lastSeq} score=${snap1.body.scoreboard?.runs}/${snap1.body.scoreboard?.wickets}`);
await new Promise((r) => setTimeout(r, 2800));
const snap2 = await j('/api/matches/demo');
check('balls advancing', snap2.body.lastSeq > snap1.body.lastSeq, `${snap1.body.lastSeq} -> ${snap2.body.lastSeq}`);
const balls = await j(`/api/matches/demo/balls?since=${snap1.body.lastSeq}`);
check('balls?since', balls.status === 200 && balls.body.balls.length >= 1);
const login = await j('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'fan@krikbuzz.live', password: 'Fan@12345' }) });
check('fan login', login.status === 200 && !!login.body.token);
const ask = await j('/api/matches/demo/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: 'What is the score?' }) });
check('grounded ask', ask.status === 200 && /\d+\/\d+/.test(ask.body.answer), ask.body.answer);
const home = await fetch(base + '/');
check('SPA served', home.status === 200 && (await home.text()).includes('Krikbuzz'));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
