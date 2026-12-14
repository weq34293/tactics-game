// Cinderward Tactics — shared constants: board geometry, terrain rules and
// the unit classes. The whole game turns on one verb: every hit SHOVES,
// and a shoved body that crashes into another body CHAIN SHOVES it onward
// into the terrain. Positioning around hazards is the real weapon.
//
// v3 geometry: the board owns the frame — 86px tiles, a slim 296px panel
// (23% of the width, down from 28%) — and every tile sits on a terraced
// elevation. Elevation is a real rule, not paint: striking downhill adds
// HIGH_GROUND_PER_LEVEL damage per level, shoving a body down a terrace
// adds DROP_PER_LEVEL fall damage per level, climbing costs move points,
// and the renderer extrudes each tile by exactly its elevation, so what
// you see raised is what the rules treat as high ground.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const COLS = 11;
export const ROWS = 7;
export const TILE = 86;
export const BOARD_X = 14;
export const BOARD_Y = 98;
export const PANEL_X = 972;
export const PANEL_W = 296;

export const HIGH_GROUND_PER_LEVEL = 3;
export const UPHILL_PER_LEVEL = 2;
export const DROP_PER_LEVEL = 4;
// Pixels of oblique extrusion per elevation level (up and slightly left).
export const ELEV_PX_Y = 10;
export const ELEV_PX_X = 3;

// Terrain codes used by the level maps in levels.js.
export const TERRAIN = {
  '.': { name: 'Embergrass', moveCost: 1, cover: 0, blurb: 'Plain ground. Pyra can ignite it.' },
  F: { name: 'Pinewood', moveCost: 2, cover: 2, blurb: 'Cover: -2 damage taken, -25% to be hit.' },
  H: { name: 'Highland', moveCost: 2, cover: 0, blurb: 'Terrace top: strike downhill +3/level, +1 range. Shove foes off it: DROP +4/level.' },
  '~': { name: 'Fordwater', moveCost: 2, cover: 0, blurb: 'Low ground. Shoved in: SOAKED, next hit +4. Douses burn.' },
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

// Elevation of one tile: the level's terrace map (state.elevations, digits
// 0-2) with terrain overrides — highland is a terrace top, the ford is
// carved low, the chasm is far below, a basalt wall towers. States built
// without a terrace map (unit tests) fall back to terrain alone.
export function tileElevation(state, x, y) {
  if (!state || x < 0 || y < 0 || x >= COLS || y >= ROWS) return 0;
  const code = state.tiles?.[y]?.[x] ?? '.';
  const base = state.elevations?.[y]?.[x] ?? 0;
  if (code === '#') return 3;
  if (code === 'O') return -2;
  if (code === '~') return Math.min(base, -1);
  if (code === 'H') return Math.max(base, 2);
  return base;
}

// Where a tile's top face is painted: raised tiles shift up-left, and the
// renderer fills the gap with cliff faces. One function, so board, units,
// arrows, floats and mouse picking all agree on where a tile lives.
export function tileOffset(state, x, y) {
  const e = tileElevation(state, x, y);
  return { ox: -e * ELEV_PX_X, oy: -e * ELEV_PX_Y, elev: e };
}

export function tileTopLeft(state, x, y) {
  const { ox, oy } = tileOffset(state, x, y);
  return { px: BOARD_X + x * TILE + ox, py: BOARD_Y + y * TILE + oy };
}

export function tileCenter(x, y, state = null) {
  const { px, py } = tileTopLeft(state, x, y);
  return { px: px + TILE / 2, py: py + TILE / 2 };
}

export function tileAtPixel(px, py, state = null) {
  // Pick the topmost painted tile under the point: scan south-to-north so
  // a cliff face or a raised top wins over the tile it overlaps.
  for (let y = ROWS - 1; y >= 0; y--) {
    for (let x = COLS - 1; x >= 0; x--) {
      const { px: tx, py: ty } = tileTopLeft(state, x, y);
      if (px >= tx && px < tx + TILE && py >= ty && py < ty + TILE) {
        return { x, y };
      }
    }
  }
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
