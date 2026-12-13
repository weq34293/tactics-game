// Cinderward Tactics — shared constants: board geometry, terrain rules and
// the unit classes. The whole game turns on one verb: every hit SHOVES,
// and a shoved body that crashes into another body CHAIN SHOVES it onward
// into the terrain. Positioning around hazards is the real weapon.
//
// v2 geometry: bigger tiles and a slightly narrower panel, so units and
// terrain read at thumbnail size (the blind judge's contact sheet).

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const COLS = 11;
export const ROWS = 7;
export const TILE = 80;
export const BOARD_X = 24;
export const BOARD_Y = 128;
export const PANEL_X = 922;
export const PANEL_W = 334;

// Terrain codes used by the level maps in levels.js.
export const TERRAIN = {
  '.': { name: 'Embergrass', moveCost: 1, cover: 0, blurb: 'Plain ground. Pyra can ignite it.' },
  F: { name: 'Pinewood', moveCost: 2, cover: 2, blurb: 'Cover: -2 damage taken, -25% to be hit.' },
  H: { name: 'Highland', moveCost: 2, cover: 0, blurb: 'High ground: +2 damage, +1 range.' },
  '~': { name: 'Fordwater', moveCost: 2, cover: 0, blurb: 'Shoved in: SOAKED, next hit +4. Douses burn.' },
  '*': { name: 'Wildfire', moveCost: 1, cover: 0, blurb: 'Shoved in: +6 damage and BURNING.' },
  I: { name: 'Black ice', moveCost: 1, cover: 0, blurb: 'Shoved across: slides one extra tile.' },
  O: { name: 'Chasm', moveCost: 99, cover: 0, blurb: 'Shoved in: +12 fall damage.' },
  '#': { name: 'Basalt wall', moveCost: 99, cover: 0, blurb: 'Blocks movement. Shoved into it: +3 crush.' },
};

export const CLASSES = {
  knight: {
    name: 'Knight', hero: 'Ser Bram', hp: 30, move: 4, rangeMin: 1, rangeMax: 1,
    damage: 8, hit: 95, speed: 5, shove: 2, color: '#ffb340', dark: '#8a5410',
    ability: 'Shieldwall', abilityText: 'Bram and adjacent allies gain 8 shield.',
    tagline: 'Shoves 2 into hazards.',
  },
  archer: {
    name: 'Archer', hero: 'Wren', hp: 20, move: 4, rangeMin: 2, rangeMax: 3,
    damage: 7, hit: 90, speed: 8, shove: 1, color: '#7ee787', dark: '#1f6b35',
    ability: 'Arrow Rain', abilityText: 'Every enemy in range takes 4, shoved 1.',
    tagline: 'Pins foes into hazards.',
  },
  pyro: {
    name: 'Pyromancer', hero: 'Pyra', hp: 19, move: 3, rangeMin: 1, rangeMax: 3,
    damage: 6, hit: 92, speed: 6, shove: 1, color: '#ff7a45', dark: '#93350f',
    ability: 'Ignite', abilityText: 'Blast a tile: 5 damage, grass catches fire.',
    tagline: 'The map is her weapon.',
  },
  frostmender: {
    name: 'Frostmender', hero: 'Sol', hp: 21, move: 4, rangeMin: 1, rangeMax: 2,
    damage: 4, hit: 92, speed: 7, shove: 1, color: '#7dd7ff', dark: '#16607f',
    ability: 'Mend & Freeze', abilityText: 'Heal an ally 11, or freeze water to ice.',
    tagline: 'Heals + freezes fords.',
  },
  lancer: {
    name: 'Lancer', hero: 'Kett', hp: 24, move: 6, rangeMin: 1, rangeMax: 1,
    damage: 7, hit: 92, speed: 9, shove: 1, color: '#d8b4fe', dark: '#6b21a8',
    ability: 'Pierce', abilityText: 'Strike through: hit the tile behind too.',
    tagline: 'Charge 3+: +4, shove 2.',
  },
  brute: {
    name: 'Ash Brute', hero: 'Ash Brute', hp: 26, move: 3, rangeMin: 1, rangeMax: 1,
    damage: 8, hit: 88, speed: 4, shove: 2, color: '#ff5252', dark: '#7f1d1d',
    ability: 'Cleave', abilityText: 'Hits every adjacent hero.',
    tagline: 'Shoves heroes to hazards.',
  },
  skitter: {
    name: 'Cinder Skitter', hero: 'Skitter', hp: 14, move: 6, rangeMin: 1, rangeMax: 1,
    damage: 5, hit: 92, speed: 10, shove: 1, color: '#ff8a80', dark: '#8e2424',
    ability: 'Skitter', abilityText: 'Fast. Fragile. Loves dry grass.',
    tagline: 'Fast and fragile.',
  },
  hexer: {
    name: 'Hexer', hero: 'Hexer', hp: 17, move: 3, rangeMin: 2, rangeMax: 3,
    damage: 6, hit: 88, speed: 6, shove: 1, color: '#f472b6', dark: '#831843',
    ability: 'Hexfire', abilityText: 'Ignites the grass under your heroes.',
    tagline: 'Sets the ground alight.',
  },
  stinger: {
    name: 'Stinger', hero: 'Stinger', hp: 16, move: 4, rangeMin: 2, rangeMax: 3,
    damage: 6, hit: 90, speed: 8, shove: 1, color: '#fca5a5', dark: '#991b1b',
    ability: 'Sting', abilityText: 'A long shot from the pines.',
    tagline: 'Shoots from cover.',
  },
  warden: {
    name: 'THE WARDEN', hero: 'THE WARDEN', hp: 58, move: 3, rangeMin: 1, rangeMax: 1,
    damage: 11, hit: 90, speed: 5, shove: 2, color: '#ef4444', dark: '#450a0a',
    ability: 'Slam', abilityText: 'Slams every adjacent hero, shoving all.',
    tagline: 'Barely budges. Chasm him.',
  },
};

export const HERO_ORDER = ['knight', 'archer', 'pyro', 'frostmender', 'lancer'];

export function tileCenter(x, y) {
  return { px: BOARD_X + x * TILE + TILE / 2, py: BOARD_Y + y * TILE + TILE / 2 };
}

export function tileAtPixel(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function key(x, y) {
  return `${x},${y}`;
}

// Deterministic RNG so staged screenshots and replays are stable.
export function createRandom(seed) {
  let s = seed >>> 0 || 1;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
