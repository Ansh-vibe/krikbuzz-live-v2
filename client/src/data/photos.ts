/* Real cricket photography (Unsplash, verified 200 on 27 Dec 2026).
   Editorial imagery only — the people/venues pictured are not the fictional
   demo teams, and all demo content stays labelled as demo. */
const u = (id: string, w = 1600) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

export const PHOTOS = {
  stadiumNight: u('1540747913346-19e32dc3e97e'),
  stadiumDay: u('1607734834519-d8576ae60ea6'),
  ballGrass: u('1531415074968-036ba1b575da'),
  batsmanDrive: u('1589801258579-18e091f4ca26'),
  batsmanCut: u('1624526267942-ab0ff8a3e972'),
  batBallDust: u('1593341646782-e0b495cff86d'),
} as const;

const ROTATION = [
  PHOTOS.stadiumNight, PHOTOS.batsmanDrive, PHOTOS.ballGrass,
  PHOTOS.batsmanCut, PHOTOS.stadiumDay, PHOTOS.batBallDust,
];

/** Deterministic photo per article/video index, sized for cards. */
export const photoFor = (index: number, w = 900) =>
  ROTATION[Math.abs(index) % ROTATION.length].replace('w=1600', `w=${w}`);
