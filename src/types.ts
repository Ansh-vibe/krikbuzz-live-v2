export type Role = 'fan' | 'admin';
export type Bucket = '0-5' | '6-10' | '11+';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  passwordHash: string;
  createdAt: string;
}

export interface Ball {
  seq: number;
  matchId: string;
  cycle: number;
  innings: number;
  over: number; // 1-based over number
  ballInOver: number; // legal balls bowled in this over AFTER this delivery
  isLegal: boolean;
  batter: string;
  bowler: string;
  batterRuns: number;
  extraRuns: number;
  extraType: 'wide' | 'no-ball' | 'bye' | 'leg-bye' | null;
  totalRuns: number;
  isWicket: boolean;
  wicketType: string | null;
  commentary: string | null;
  commentarySource: 'llm' | 'template' | null;
  createdAt: string;
}

export interface Prediction {
  id: string;
  userId: string;
  matchId: string;
  cycle: number;
  innings: number;
  over: number;
  bucket: Bucket;
  awardedPoints: number | null;
  status: 'pending' | 'settled' | 'void';
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  matchId: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: string;
}

export interface MatchState {
  id: string;
  name: string;
  homeTeam: string;
  awayTeam: string;
  status: 'live';
  cycle: number;
  innings: number;
  target: number | null;
  lastSeq: number;
}

export interface Scoreboard {
  cycle: number;
  innings: number;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  target: number | null;
  requiredRunRate: number | null;
  battingTeam: string;
  bowlingTeam: string;
  currentOver: number;
  thisOver: Ball[];
  predictionTarget: { innings: number; over: number } | null;
  innings1: { runs: number; wickets: number; overs: string } | null;
  lastBallAt: string | null;
}
