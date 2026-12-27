/* Fictional demo teams for the always-live simulated match. Original names,
   invented for Krikbuzz Live — not real teams or real people. */
export const HOME_TEAM = 'Kanpur Kings';
export const AWAY_TEAM = 'Lucknow Lions';

export const HOME_XI = [
  'Arjun Rathore', 'Vikram Sethi', 'Rohan Malhotra', 'Kabir Anand', 'Dev Chauhan',
  'Nikhil Verma', 'Sameer Qureshi', 'Tarun Bisht', 'Ishaan Kapoor', 'Rahul Negi', 'Manav Tyagi',
];
export const AWAY_XI = [
  'Aditya Rao', 'Farhan Sheikh', 'Kunal Desai', 'Yash Thakur', 'Pranav Iyer',
  'Sahil Mehta', 'Ritesh Pal', 'Varun Gill', 'Ankit Saxena', 'Deepak Yadav', 'Suraj Pandey',
];

export const battingOrder = (innings: number) => (innings === 1 ? HOME_XI : AWAY_XI);
export const bowlingOrder = (innings: number) => (innings === 1 ? AWAY_XI : HOME_XI);
export const battingTeam = (innings: number) => (innings === 1 ? HOME_TEAM : AWAY_TEAM);
export const bowlingTeam = (innings: number) => (innings === 1 ? AWAY_TEAM : HOME_TEAM);

/** Rotate five bowlers so nobody bowls consecutive overs. */
export function bowlerForOver(innings: number, over: number): string {
  const xi = bowlingOrder(innings);
  const rotation = [10, 9, 8, 7, 6];
  return xi[rotation[(over - 1) % rotation.length]];
}
