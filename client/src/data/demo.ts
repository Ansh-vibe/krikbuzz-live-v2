/* ------------------------------------------------------------------ *
 * DEMO DATASET — clearly labelled sample content.
 * Everything here is fictional and illustrative: invented teams, players,
 * news and numbers that show the full platform surface until a licensed
 * cricket data provider is wired in (see ARCHITECTURE.md). Nothing here
 * is presented as real scores, real people or real news. The genuinely
 * live element is the simulated demo match streamed from the server.
 * ------------------------------------------------------------------ */

export interface DemoTeam {
  id: string; name: string; short: string; city: string;
  colors: [string, string]; captain: string; coach: string;
  homeGround: string; founded: number; titles: number;
}

export const DEMO_TEAMS: DemoTeam[] = [
  { id: 'kanpur-kings', name: 'Kanpur Kings', short: 'KAN', city: 'Kanpur', colors: ['#0e7a3d', '#b8e62e'], captain: 'Arjun Rathore', coach: 'Demo Coach A', homeGround: 'Green Park (demo listing)', founded: 2024, titles: 1 },
  { id: 'lucknow-lions', name: 'Lucknow Lions', short: 'LKO', city: 'Lucknow', colors: ['#1d4e89', '#7ec8e3'], captain: 'Aditya Rao', coach: 'Demo Coach B', homeGround: 'Ekana (demo listing)', founded: 2024, titles: 0 },
  { id: 'delhi-dynamos', name: 'Delhi Dynamos', short: 'DEL', city: 'Delhi', colors: ['#7c2d12', '#f59e0b'], captain: 'Samar Khan', coach: 'Demo Coach C', homeGround: 'Capital Arena (demo)', founded: 2023, titles: 2 },
  { id: 'mumbai-mariners', name: 'Mumbai Mariners', short: 'MUM', city: 'Mumbai', colors: ['#0f3d5c', '#38bdf8'], captain: 'Nikhil Dube', coach: 'Demo Coach D', homeGround: 'Harbour Oval (demo)', founded: 2023, titles: 1 },
  { id: 'chennai-chargers', name: 'Chennai Chargers', short: 'CHE', city: 'Chennai', colors: ['#b45309', '#f59e0b'], captain: 'Karthik Subramani', coach: 'Demo Coach E', homeGround: 'Southern Bowl (demo)', founded: 2024, titles: 0 },
  { id: 'kolkata-comets', name: 'Kolkata Comets', short: 'KOL', city: 'Kolkata', colors: ['#4c1d95', '#a78bfa'], captain: 'Debjit Sen', coach: 'Demo Coach F', homeGround: 'Eastern Gardens (demo)', founded: 2023, titles: 1 },
  { id: 'jaipur-jaguars', name: 'Jaipur Jaguars', short: 'JAI', city: 'Jaipur', colors: ['#be185d', '#f9a8d4'], captain: 'Harsh Vardhan', coach: 'Demo Coach G', homeGround: 'Pink City Arena (demo)', founded: 2024, titles: 0 },
  { id: 'pune-panthers', name: 'Pune Panthers', short: 'PUN', city: 'Pune', colors: ['#134e4a', '#2dd4bf'], captain: 'Omkar Joshi', coach: 'Demo Coach H', homeGround: 'Deccan Dome (demo)', founded: 2024, titles: 0 },
];

export type Role = 'Batter' | 'Bowler' | 'All-rounder' | 'Wicket-keeper';

export interface DemoPlayer {
  id: string; name: string; teamId: string; role: Role;
  battingStyle: string; bowlingStyle: string; age: number; credits: number;
  stats: Record<'Test' | 'ODI' | 'T20I', { matches: number; runs: number; avg: number; sr: number; wickets: number; econ: number; best: string }>;
  rating: { batting: number; bowling: number; allRounder: number };
}

const SQUADS: Record<string, string[]> = {
  'kanpur-kings': ['Arjun Rathore', 'Vikram Sethi', 'Rohan Malhotra', 'Kabir Anand', 'Dev Chauhan', 'Nikhil Verma', 'Sameer Qureshi', 'Tarun Bisht', 'Ishaan Kapoor', 'Rahul Negi', 'Manav Tyagi'],
  'lucknow-lions': ['Aditya Rao', 'Farhan Sheikh', 'Kunal Desai', 'Yash Thakur', 'Pranav Iyer', 'Sahil Mehta', 'Ritesh Pal', 'Varun Gill', 'Ankit Saxena', 'Deepak Yadav', 'Suraj Pandey'],
  'delhi-dynamos': ['Samar Khan', 'Rishi Malhotra', 'Anmol Gupta', 'Chirag Bansal', 'Devansh Rana', 'Eshan Mallick', 'Faiz Ahmad', 'Gaurav Tomar', 'Harshit Bora', 'Irfan Qureshi', 'Jatin Arora'],
  'mumbai-mariners': ['Nikhil Dube', 'Omkar Patil', 'Pratik Sawant', 'Rohit Verma', 'Sahil Bhatt', 'Tejas Kulkarni', 'Uday Shetty', 'Vivek Menon', 'Wasim Raza', 'Yuvraj Chauhan', 'Zaid Ansari'],
  'chennai-chargers': ['Karthik Subramani', 'Ashwin Raj', 'Bala Murugan', 'Chandru Sekar', 'Dinesh Rajan', 'Elango V', 'Feroz Ali', 'Gokul Nath', 'Hari Prasad', 'Ilayaraja M', 'Jeeva Anand'],
  'kolkata-comets': ['Debjit Sen', 'Abir Chatterjee', 'Bikram Das', 'Chayan Bose', 'Debabrata Roy', 'Emon Ghosh', 'Faisal Rahman', 'Goutam Pal', 'Himadri Saha', 'Indranil Kar', 'Joydeep Mitra'],
  'jaipur-jaguars': ['Harsh Vardhan', 'Aakash Meena', 'Bhavesh Rathod', 'Chetan Rathore', 'Deepak Solanki', 'Eklavya Singh', 'Fateh Singh', 'Girish Yadav', 'Hemant Bhati', 'Ishwar Lal', 'Jitendra Kumar'],
  'pune-panthers': ['Omkar Joshi', 'Aditya Kulkarni', 'Bhushan Patil', 'Chinmay Deshpande', 'Digvijay Mane', 'Eknath Mane', 'Firoz Shaikh', 'Ganesh Gaikwad', 'Hrishikesh Patwardhan', 'Indrajit Pawar', 'Jayant Shukla'],
};

function seeded(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; return ((h >>> 0) % 10000) / 10000; };
}

const ROLES: Role[] = ['Batter', 'Batter', 'Wicket-keeper', 'Batter', 'All-rounder', 'All-rounder', 'Bowler', 'Bowler', 'Bowler', 'Bowler', 'Bowler'];
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function makePlayer(teamId: string, name: string, idx: number): DemoPlayer {
  const rnd = seeded(`${teamId}:${name}`);
  const role = ROLES[idx % ROLES.length];
  const batBase = role === 'Bowler' ? 18 : role === 'All-rounder' ? 34 : 44;
  const bowlBase = role === 'Bowler' ? 90 : role === 'All-rounder' ? 55 : 8;
  const fmt = (scale: number, srBase: number) => {
    const matches = Math.round(8 + rnd() * 60 * scale);
    const avg = Math.round(batBase * (0.55 + rnd() * 0.8) * 10) / 10;
    return {
      matches, runs: Math.round(matches * avg * (0.7 + rnd() * 0.5)), avg,
      sr: Math.round((srBase + rnd() * 35) * 10) / 10,
      wickets: Math.round(matches * (bowlBase / 100) * (0.6 + rnd() * 1.1)),
      econ: Math.round((6.4 + rnd() * 3.2) * 100) / 100,
      best: `${Math.floor(rnd() * 5)}/${Math.floor(8 + rnd() * 30)}`,
    };
  };
  const batting = Math.round(420 + rnd() * 480 + (role === 'Batter' || role === 'Wicket-keeper' ? 90 : 0));
  const bowling = Math.round(380 + rnd() * 470 + (role === 'Bowler' ? 110 : 0));
  return {
    id: slug(name), name, teamId, role,
    battingStyle: rnd() > 0.32 ? 'Right-hand bat' : 'Left-hand bat',
    bowlingStyle: role === 'Batter' || role === 'Wicket-keeper' ? 'Occasional part-time' : rnd() > 0.45 ? 'Right-arm fast-medium' : 'Right-arm off-break',
    age: 19 + Math.floor(rnd() * 16),
    credits: Math.round((6 + rnd() * 5.5) * 2) / 2,
    stats: { Test: fmt(0.5, 52), ODI: fmt(0.8, 86), T20I: fmt(1, 124) },
    rating: { batting, bowling, allRounder: Math.round((batting + bowling) / 2 + rnd() * 60) },
  };
}

export const DEMO_PLAYERS: DemoPlayer[] = DEMO_TEAMS.flatMap((t) =>
  (SQUADS[t.id] ?? []).map((name, i) => makePlayer(t.id, name, i)));

export const teamById = (id: string) => DEMO_TEAMS.find((t) => t.id === id);
export const playerById = (id: string) => DEMO_PLAYERS.find((p) => p.id === id);
export const squadOf = (teamId: string) => DEMO_PLAYERS.filter((p) => p.teamId === teamId);

export type RankFormat = 'Test' | 'ODI' | 'T20I';
export type RankKind = 'Batting' | 'Bowling' | 'All-rounder' | 'Teams';

export function demoRankings(format: RankFormat, kind: RankKind) {
  if (kind === 'Teams') {
    return DEMO_TEAMS.map((t) => ({
      name: t.name, team: t.city, id: t.id,
      rating: Math.round(118 - seeded(`${format}:${t.id}`)() * 22),
    })).sort((a, b) => b.rating - a.rating).map((r, i) => ({ ...r, rank: i + 1 }));
  }
  const key = kind === 'Batting' ? 'batting' : kind === 'Bowling' ? 'bowling' : 'allRounder';
  return [...DEMO_PLAYERS]
    .map((p) => ({
      name: p.name, team: teamById(p.teamId)?.short ?? '', id: p.id,
      rating: Math.round(p.rating[key] * (format === 'Test' ? 0.94 : format === 'ODI' ? 1 : 1.05)),
    }))
    .sort((a, b) => b.rating - a.rating).slice(0, 20)
    .map((r, i) => ({ ...r, rank: i + 1 }));
}

/* ------------------------------------------------------------------ news */

export interface DemoArticle {
  slug: string; title: string; category: string; author: string;
  date: string; readMins: number; excerpt: string; body: string[]; hue: number;
}
export const NEWS_CATEGORIES = ['All', 'Match Reports', 'Analysis', 'Team Updates', 'Rankings', 'Interviews', 'Auction'];

const article = (slug: string, title: string, category: string, hue: number, excerpt: string, body: string[]): DemoArticle => ({
  slug, title, category, hue, excerpt, body,
  author: 'Krikbuzz Demo Desk', date: 'Demo article · sample content', readMins: 3 + (slug.length % 4),
});

export const DEMO_NEWS: DemoArticle[] = [
  article('demo-powerplay-blueprint', 'The powerplay blueprint: how demo teams rethink the first six overs', 'Analysis', 140,
    'Sample analysis piece showing the editorial layout once a licensed news feed is connected.',
    ['This is a demo article. It exists to show the article layout, related stories and sharing controls with realistic-length content.',
     'In production this slot would be filled by licensed editorial content or your own newsroom CMS, managed from the admin dashboard.',
     'Numbers in demo content are illustrative only and are never presented as real match statistics.']),
  article('demo-kings-lions-preview', 'Kanpur Kings vs Lucknow Lions: demo match preview', 'Match Reports', 200,
    'A preview card for the always-live simulated fixture running on this site right now.',
    ['The Kings and Lions are the two fictional teams in the live simulated match on Krikbuzz Live. Open Live Scores to watch the current cycle.',
     'Every ball is derived deterministically from wall-clock time on the server, so every visitor sees the identical score.',
     'Predictions, chat and Ask the Match all read from that same ball sequence, so the whole site agrees with the scoreboard.']),
  article('demo-death-bowling', 'Death bowling in the demo league: yorkers, slower balls and nerve', 'Analysis', 20,
    'Illustrative feature on the final overs, clearly labelled as sample editorial content.',
    ['Demo feature text. A real version would be written from verified ball-by-ball data.',
     'The match centre already charts Manhattan and run-rate views from the ball sequence, ready for real data.']),
  article('demo-rankings-shuffle', 'Demo rankings shuffle after a fictional weekend of cricket', 'Rankings', 265,
    'Sample rankings story. Rankings tables here are demo data until a licensed provider is connected.',
    ['This story is sample content demonstrating the news template.',
     'Rankings pages carry a visible Demo data label: honest labelling beats invented authority.']),
  article('demo-captain-interview', '"We back our youngsters" — a demo captain interview', 'Interviews', 320,
    'Sample interview format using a fictional demo captain.',
    ['Demo interview. No real person said any of this; it demonstrates the article template.',
     'Author, date and source attribution slots are already in place for real editorial content.']),
  article('demo-auction-purse', 'Auction purse strategy: a demo explainer for fantasy managers', 'Auction', 45,
    'How credit budgets work in the Fantasy Centre, explained with sample numbers.',
    ['The Fantasy Centre is informational only: pick an XI within 100 credits, choose captain and vice-captain, estimate points.',
     'No paid contests, no prizes, no gambling mechanics — by design.']),
  article('demo-team-update', 'Team update: demo squad rotation explained', 'Team Updates', 170,
    'Sample team-news card showing category filtering on the news page.',
    ['Demo team update. Squad pages list the fictional demo squads with roles and illustrative career tables.']),
  article('demo-wagon-wheel', 'Reading a wagon wheel: where the boundaries really go', 'Analysis', 95,
    'The match centre shot map plots boundary balls from the demo feed.',
    ['Shot direction is not part of the demo ball record, so the wagon wheel uses a deterministic illustrative angle per ball and says so on the chart.',
     'With a licensed feed carrying shot data, the same component plots real directions.']),
];

/* ------------------------------------------------------- series & fixtures */

export interface DemoFixture {
  id: string; home: string; away: string; series: string; format: string;
  venue: string; when: string; status: 'upcoming' | 'completed';
  result?: string; scoreLine?: string;
}

export const DEMO_SERIES = [
  { id: 'demo-t20-league', name: 'Krikbuzz Demo T20 League', format: 'T20', window: 'Demo season window', teams: DEMO_TEAMS.map((t) => t.id) },
  { id: 'demo-odi-cup', name: 'Demo ODI Cup', format: 'ODI', window: 'Demo season window', teams: DEMO_TEAMS.slice(0, 6).map((t) => t.id) },
  { id: 'demo-test-championship', name: 'Demo Test Championship', format: 'Test', window: 'Demo season window', teams: DEMO_TEAMS.slice(0, 4).map((t) => t.id) },
];

const fx = (id: string, home: string, away: string, series: string, format: string, when: string,
  status: 'upcoming' | 'completed', result?: string, scoreLine?: string): DemoFixture => ({
  id, home, away, series, format, when, status, result, scoreLine,
  venue: teamById(home)?.homeGround ?? 'Demo venue',
});

export const DEMO_FIXTURES: DemoFixture[] = [
  fx('fx1', 'delhi-dynamos', 'mumbai-mariners', 'Krikbuzz Demo T20 League', 'T20', 'Today · 7:30 PM IST (demo)', 'upcoming'),
  fx('fx2', 'chennai-chargers', 'kolkata-comets', 'Krikbuzz Demo T20 League', 'T20', 'Tomorrow · 7:30 PM IST (demo)', 'upcoming'),
  fx('fx3', 'jaipur-jaguars', 'pune-panthers', 'Krikbuzz Demo T20 League', 'T20', 'Day after · 3:30 PM IST (demo)', 'upcoming'),
  fx('fx4', 'kanpur-kings', 'delhi-dynamos', 'Demo ODI Cup', 'ODI', 'This weekend · 1:30 PM IST (demo)', 'upcoming'),
  fx('fx5', 'lucknow-lions', 'chennai-chargers', 'Demo ODI Cup', 'ODI', 'Next week · 1:30 PM IST (demo)', 'upcoming'),
  fx('fx6', 'mumbai-mariners', 'kanpur-kings', 'Demo Test Championship', 'Test', 'Next month · 9:30 AM IST (demo)', 'upcoming'),
  fx('r1', 'kanpur-kings', 'lucknow-lions', 'Krikbuzz Demo T20 League', 'T20', 'Yesterday (demo result)', 'completed', 'Kanpur Kings won by 6 wickets (demo)', 'LKO 168/7 · KAN 171/4 (18.2 ov)'),
  fx('r2', 'delhi-dynamos', 'chennai-chargers', 'Krikbuzz Demo T20 League', 'T20', '2 days ago (demo result)', 'completed', 'Delhi Dynamos won by 12 runs (demo)', 'DEL 189/5 · CHE 177/9 (20 ov)'),
  fx('r3', 'mumbai-mariners', 'jaipur-jaguars', 'Krikbuzz Demo T20 League', 'T20', '3 days ago (demo result)', 'completed', 'Mumbai Mariners won by 3 wickets (demo)', 'JAI 154/8 · MUM 158/7 (19.1 ov)'),
  fx('r4', 'pune-panthers', 'kolkata-comets', 'Demo ODI Cup', 'ODI', 'Last week (demo result)', 'completed', 'Kolkata Comets won by 4 wickets (demo)', 'PUN 268/9 · KOL 272/6 (47.3 ov)'),
];

export const DEMO_POINTS = DEMO_TEAMS.map((t, i) => {
  const played = 7;
  const won = Math.max(1, 6 - i - (i % 2));
  return { team: t, played, won, lost: played - won, points: won * 2, nrr: Math.round((0.92 - i * 0.24) * 1000) / 1000 };
}).sort((a, b) => b.points - a.points || b.nrr - a.nrr);

export const topScorers = [...DEMO_PLAYERS].sort((a, b) => b.stats.T20I.runs - a.stats.T20I.runs).slice(0, 5);
export const topWicketTakers = [...DEMO_PLAYERS].sort((a, b) => b.stats.T20I.wickets - a.stats.T20I.wickets).slice(0, 5);

export const DEMO_VIDEOS = [
  { id: 'v1', title: 'Demo highlights: best catches of the simulated season', duration: '4:12', category: 'Highlights', hue: 140 },
  { id: 'v2', title: 'Demo feature: inside the Krikbuzz Live match engine', duration: '6:03', category: 'Features', hue: 205 },
  { id: 'v3', title: 'Demo analysis: reading the Manhattan chart', duration: '3:47', category: 'Analysis', hue: 20 },
  { id: 'v4', title: 'Demo moments: sixes that cleared the demo stands', duration: '2:58', category: 'Highlights', hue: 275 },
  { id: 'v5', title: 'Demo explainer: deterministic balls and reconnect replay', duration: '5:21', category: 'Features', hue: 330 },
  { id: 'v6', title: 'Demo press conference: fictional captains, real template', duration: '8:10', category: 'Interviews', hue: 95 },
];

export const DEMO_POLLS = [
  { id: 'poll-winner', question: 'Who wins the live demo match?', options: ['Kanpur Kings', 'Lucknow Lions'], base: [412, 365] },
  { id: 'poll-format', question: 'Best format to watch with friends?', options: ['T20', 'ODI', 'Test'], base: [638, 214, 187] },
  { id: 'poll-feature', question: 'Favourite Krikbuzz Live feature?', options: ['Predictions', 'Ask the Match', 'Fan chat', 'AI commentary'], base: [296, 341, 178, 229] },
];
