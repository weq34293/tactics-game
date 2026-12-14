// The three maps. Each one teaches a new way to weaponise the ground:
// map 1 fire, the ford and the chain shove, map 2 black ice and the
// chasm, map 3 the Warden on his crown of basalt, where only a chasm
// shove truly hurts him. Enemy starts are paired up on purpose: domino
// lines are there for the player who spots them.
//
// Legend: . embergrass  F pinewood  H highland  ~ fordwater  * wildfire
//         I black ice   O chasm     # basalt wall
// POWDER KEGS (v3) sit on plain tiles near the domino lines: slam a foe
// into one (or shoot it) and the blast shoves everyone within a tile,
// chain-detonating any neighbouring barrel. They block movement.

export const LEVELS = [
  {
    name: '1 · EMBER FORD',
    objective: 'DEFEAT THE ASH BAND',
    hint: 'Every hit SHOVES — slam foes into POWDER KEGS!',
    rows: [
      '..F....F...',
      '.H..~~..F..',
      '....~~.**..',
      '.F..~~.*...',
      '....~~..F..',
      '..H....##..',
      '...F.......',
    ],
    kegs: [{ x: 6, y: 1 }, { x: 8, y: 3 }, { x: 6, y: 5 }],
    heroes: [
      { cls: 'knight', x: 3, y: 3 },
      { cls: 'archer', x: 1, y: 2 },
      { cls: 'pyro', x: 2, y: 4 },
      { cls: 'frostmender', x: 1, y: 5 },
      { cls: 'lancer', x: 2, y: 1 },
    ],
    enemies: [
      { cls: 'brute', x: 6, y: 3 },
      { cls: 'skitter', x: 7, y: 1 },
      { cls: 'skitter', x: 8, y: 5 },
      { cls: 'stinger', x: 9, y: 2 },
      { cls: 'hexer', x: 9, y: 4 },
    ],
  },
  {
    name: '2 · THE BLACK ICE',
    objective: 'CROSS AND CLEAR THE ICE',
    hint: 'Shoves slide on ice. Kegs blow foes into the chasm.',
    rows: [
      '..F..II..F.',
      '.H...II....',
      '....III.OO.',
      '.F..III.O..',
      '....II...F.',
      '..H..II.##.',
      '...F..I....',
    ],
    kegs: [{ x: 7, y: 3 }, { x: 8, y: 4 }, { x: 5, y: 6 }],
    heroes: [
      { cls: 'knight', x: 3, y: 3 },
      { cls: 'archer', x: 1, y: 1 },
      { cls: 'pyro', x: 2, y: 5 },
      { cls: 'frostmender', x: 1, y: 4 },
      { cls: 'lancer', x: 3, y: 1 },
    ],
    enemies: [
      { cls: 'brute', x: 6, y: 3 },
      { cls: 'brute', x: 8, y: 5 },
      { cls: 'skitter', x: 7, y: 1 },
      { cls: 'hexer', x: 9, y: 2 },
      { cls: 'stinger', x: 9, y: 4 },
      { cls: 'skitter', x: 8, y: 6 },
    ],
  },
  {
    name: '3 · THE WARDEN’S CROWN',
    objective: 'DEFEAT THE WARDEN',
    hint: 'He shrugs off shoves. Keg-blast him to the chasm.',
    rows: [
      '..F..##..F.',
      '.H......H..',
      '....OO.....',
      '.F..OO..F..',
      '....OO.....',
      '..H.....*..',
      '...F..**...',
    ],
    kegs: [{ x: 8, y: 2 }, { x: 6, y: 5 }],
    heroes: [
      { cls: 'knight', x: 3, y: 3 },
      { cls: 'archer', x: 1, y: 2 },
      { cls: 'pyro', x: 2, y: 4 },
      { cls: 'frostmender', x: 1, y: 5 },
      { cls: 'lancer', x: 2, y: 1 },
    ],
    enemies: [
      { cls: 'warden', x: 7, y: 3 },
      { cls: 'brute', x: 8, y: 1 },
      { cls: 'hexer', x: 9, y: 3 },
      { cls: 'stinger', x: 8, y: 5 },
      { cls: 'skitter', x: 6, y: 5 },
    ],
  },
];
