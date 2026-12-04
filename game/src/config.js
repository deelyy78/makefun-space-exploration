// Astral Drift — tuning, names and resources. One place for every number
// the game balances on, so a balance change never means hunting through logic.
export const CONFIG = {
  // World: the Veil Reach sector, in world units (1 unit = 1 km of fiction).
  worldRadius: 5200,
  seedDefault: 1,
  // Ship.
  shipThrust: 420, // acceleration units/s^2 while thrusting
  shipMaxSpeed: 340,
  shipTurnRate: 3.4, // rad/s
  shipRadius: 14,
  fuelMax: 100,
  fuelBurn: 7.5, // per second of full thrust
  fuelScoopRate: 12, // per second while scooping a comet
  hullMax: 100,
  asteroidDamage: 14,
  flareDamage: 6, // per second inside a flare front
  // Scanning.
  scanRange: 190, // must be this close to a body to scan it
  scanTime: 2.2, // seconds of held scan to chart a body
  scanBeam: 260,
  // Mission.
  missionSeconds: 360, // 6:00 on the clock
  anomaliesToChart: 5,
  surveyPerAnomaly: 100,
  surveyPerPlanet: 40,
  // Scoring.
  scoreAnomaly: 250,
  scorePlanet: 100,
  scoreComet: 60,
  scoreReturn: 500,
  scoreFuelBonus: 4, // per fuel unit left at debrief
  scoreTimeBonus: 3, // per second left on the clock at debrief
};

// Original names for this sector — nothing borrowed from any other game.
export const PLANET_NAMES = [
  'Kestrel', 'Vireo', 'Thessaly', 'Ondine', 'Bracken',
  'Solenne', 'Pell', 'Ivo', 'Marlowe',
];
export const PLANET_KINDS = [
  { kind: 'ember', color: '#e0653a', glow: '#ff9a5c' },
  { kind: 'verdant', color: '#4fae62', glow: '#8fe0a0' },
  { kind: 'azure', color: '#4a7fd6', glow: '#8fb8ff' },
  { kind: 'amber', color: '#d8a24a', glow: '#ffd98a' },
  { kind: 'violet', color: '#8a5fd0', glow: '#c0a0ff' },
  { kind: 'pale', color: '#c8ccd4', glow: '#ffffff' },
  { kind: 'rust', color: '#a8542e', glow: '#e08a5c' },
  { kind: 'teal', color: '#3aa8a0', glow: '#7fe0d8' },
  { kind: 'rose', color: '#d06a8a', glow: '#ff9ab8' },
];
export const ANOMALY_NAMES = [
  'The Hollow Choir', 'Veil Lace', 'The Quiet Engine',
  'Salt Cathedral', 'The Long Signal',
];
export const RESOURCES = {
  helium: { name: 'Helium-3', color: '#8fd8ff', unit: 'can' },
  xeno: { name: 'Xenocrystal', color: '#c98fff', unit: 'shard' },
  ferrite: { name: 'Ferrite', color: '#ffb37a', unit: 'ingot' },
};
export const COMET_NAMES = ['Duskfall', 'Quiet Ember', 'Long Tail'];
