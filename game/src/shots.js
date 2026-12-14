// Staged screenshot scenes (?shot=cover|chain|boss|victory). Each one is
// a real mid-battle state built through the game's own loaders — worn
// health bars, burning foes, a live preview, one frame resolved through
// the actual strike code — never a mock-up. The set tells one story:
// cover previews the terrace domino into twin powder kegs
// (KEG x2, CHAIN x5, 75 damage, 3 down), frame
// two lands a chain on black ice, frame three shoves the Warden off his
// crown into the chasm, frame four is the payoff. Enemy INTENT arrows
// and pills are live in every frame, computed by the real planner.

export function stageShot(name, game) {
  if (name === 'chain') return stageIceChain(game);
  if (name === 'boss') return stageWardenShove(game);
  if (name === 'victory') return stageVictory(game);
  return stageCover(game);
}

function place(game, cls, x, y, hp) {
  const unit = game.unitByClass(cls);
  if (!unit) return null;
  unit.x = x;
  unit.y = y;
  if (hp !== undefined) unit.hp = hp;
  return unit;
}

function setElevations(state, rows) {
  state.elevations = rows.map((row) => row.split('').map(Number));
}

// COVER: Bram stands on the terrace top (elevation 2) and is about to
// shove the Ash Brute into the Skitter into the Stinger. The domino
// falls off the terrace edge through the wildfire into twin powder
// kegs that chain-detonate and blast the Hexer into the Skitter at
// the basin edge — CHAIN x5: 11 hit (HIGH GROUND +3) + 43 chain +
// 21 keg = 75 total, 3 down,
// exact preview on the
// card, blast radius lit, fat arrow through all three bodies, and
// every surviving foe's INTENT telegraphed in red.
function stageCover(game) {
  const { state } = game;
  game.loadLevel(0);
  state.round = 2;
  state.kills = 1;
  // Terrace layout for the shot: ridge west, domino shelf at elevation
  // 1, fire basin at 0. The ford still carves its low channel north and
  // south of the lane; stepping stones cross it on Bram's row.
  setElevations(state, [
    '11122110000',
    '12222110000',
    '11222110000',
    '11221110000',
    '11121110000',
    '11221110000',
    '11111100000',
  ]);
  state.tiles[3][3] = 'H'; // Bram's terrace top
  state.tiles[3][4] = '.';
  state.tiles[3][5] = '.';
  state.tiles[3][6] = '.';
  // Props fill the basin so no empty green reads at thumbnail size:
  // pines, a second fire, black ice, a chasm mouth in the corner.
  state.tiles[0][0] = 'F';
  state.tiles[0][10] = 'F';
  state.tiles[1][9] = 'I';
  state.tiles[2][10] = '*';
  state.tiles[4][10] = 'F';
  state.tiles[6][0] = 'F';
  state.tiles[6][10] = 'O';
  place(game, 'knight', 3, 3, 24);
  place(game, 'archer', 1, 1, 20);
  place(game, 'lancer', 2, 2, 18);
  place(game, 'pyro', 2, 4, 15);
  place(game, 'frostmender', 2, 5, 21);
  place(game, 'brute', 4, 3, 14);
  const skitters = state.units.filter((u) => u.cls === 'skitter');
  skitters[0].x = 5; skitters[0].y = 3; skitters[0].hp = 14;
  skitters[1].x = 10; skitters[1].y = 5; skitters[1].hp = 9; skitters[1].burning = 2;
  place(game, 'stinger', 6, 3, 13);
  place(game, 'hexer', 9, 4, 17);
  state.kegs = [
    { id: 100, x: 8, y: 3 }, { id: 101, x: 8, y: 4 }, { id: 102, x: 6, y: 1 },
  ];
  game.setActive('knight');
  state.hover = { x: 4, y: 3 };
  state.cursor = { x: 4, y: 3 };
  state.banner = null;
  return state;
}

// FRAME TWO (peak action): Wren shoots downhill from the ridge (HIGH
// GROUND +3); her arrow pins the Skitter into the Brute on the ice
// terrace, both drop a level, and the Brute slides off the ice into the
// chasm — 36 damage, resolved through the real strike code, floats and
// landing tiles included. The compact banner sits over the top row
// only, clear of the action.
function stageIceChain(game) {
  const { state } = game;
  game.loadLevel(1);
  state.kegs = [{ id: 100, x: 8, y: 5 }, { id: 101, x: 2, y: 6 }];
  state.round = 3;
  state.kills = 1;
  // The ford froze solid this round: ice runs right up to a chasm lip
  // that cracked open at (8,4).
  state.tiles[4][6] = 'I';
  state.tiles[4][7] = 'I';
  state.tiles[4][8] = 'O';
  place(game, 'archer', 3, 4, 16);
  place(game, 'knight', 3, 3, 21);
  place(game, 'pyro', 2, 5, 13);
  place(game, 'frostmender', 1, 5, 21);
  place(game, 'lancer', 1, 3, 20);
  const skitters = state.units.filter((u) => u.cls === 'skitter');
  skitters[0].x = 5; skitters[0].y = 4; skitters[0].hp = 14;
  skitters[1].x = 10; skitters[1].y = 5; skitters[1].hp = 14;
  const brutes = state.units.filter((u) => u.cls === 'brute');
  brutes[0].x = 6; brutes[0].y = 4; brutes[0].hp = 26;
  brutes[1].x = 8; brutes[1].y = 5; brutes[1].hp = 18;
  place(game, 'hexer', 9, 3, 12);
  place(game, 'stinger', 9, 4, 16);
  game.setActive('archer');
  // Resolve the real strike: 10 hit + skitter 7 + brute 19 = 36.
  game.strike('archer', 'skitter');
  state.hasActed = true;
  state.banner = {
    text: 'CHAIN SHOVE ×2!',
    sub: 'Terrace drop, ice slide, chasm fall — 36 damage from one arrow.',
    until: state.time + 999,
  };
  state.hover = { x: 8, y: 4 };
  state.cursor = { x: 8, y: 4 };
  return state;
}

// FRAME THREE: Bram on the crown terrace east of the Warden, one shove
// feeds him the chasm — HIGH GROUND +3 on the hit, +12 fall, 23 total
// previewed exactly. The Warden's own INTENT pill looms over him.
function stageWardenShove(game) {
  const { state } = game;
  game.loadLevel(2);
  state.round = 4;
  state.kills = 3;
  state.tiles[3][7] = 'H'; // crown terrace top
  place(game, 'knight', 7, 3, 17);
  place(game, 'warden', 6, 3, 41);
  place(game, 'archer', 1, 1, 14);
  place(game, 'pyro', 2, 4, 11);
  place(game, 'frostmender', 2, 5, 18);
  place(game, 'lancer', 3, 1, 20);
  place(game, 'brute', 9, 1, 12);
  place(game, 'hexer', 10, 3, 9);
  place(game, 'stinger', 9, 5, 16);
  place(game, 'skitter', 7, 5, 7);
  const knight = game.unitByClass('knight');
  knight.shield = 8;
  game.setActive('knight');
  state.hover = { x: 6, y: 3 };
  state.cursor = { x: 6, y: 3 };
  state.banner = null;
  return state;
}

// FRAME FOUR (payoff): the crown is yours — big heroes, stars, confetti.
function stageVictory(game) {
  const { state } = game;
  game.loadLevel(2);
  state.round = 4;
  state.kills = 14;
  place(game, 'knight', 6, 3, 19);
  place(game, 'archer', 1, 1, 14);
  place(game, 'pyro', 2, 4, 11);
  place(game, 'frostmender', 2, 5, 18);
  place(game, 'lancer', 3, 1, 20);
  for (const unit of state.units) {
    if (unit.side === 'enemy') unit.hp = 0;
  }
  game.setActive('knight');
  state.phase = 'campaign';
  state.banner = null;
  return state;
}
