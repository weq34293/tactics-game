// Staged screenshot scenes (?shot=cover|chain|boss|victory). Each one is
// a real mid-battle state built through the game's own loaders — worn
// health bars, burning foes, a live preview, one frame resolved through
// the actual strike code — never a mock-up. The set tells one story:
// cover previews the CHAIN SHOVE, frame two lands it on black ice,
// frame three feeds the Warden his chasm, frame four is the payoff.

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

// COVER: Bram is about to shove the Ash Brute INTO the Skitter, dominoing
// both through the wildfire — CHAIN x2, 26 total, exact preview on the
// card and a fat arrow spearing through both bodies into the flames.
function stageCover(game) {
  const { state } = game;
  game.loadLevel(0);
  state.round = 2;
  state.kills = 1;
  // Stepping stones in the ford put Bram west of the domino line;
  // the wildfire tile at (7,3) is the map's own.
  state.tiles[3][4] = '.';
  state.tiles[3][5] = '.';
  place(game, 'knight', 4, 3, 24);
  place(game, 'archer', 1, 1, 20);
  place(game, 'pyro', 3, 4, 15);
  place(game, 'frostmender', 2, 5, 21);
  place(game, 'lancer', 3, 1, 18);
  place(game, 'brute', 5, 3, 19);
  const skitters = state.units.filter((u) => u.cls === 'skitter');
  skitters[0].x = 6; skitters[0].y = 3; skitters[0].hp = 14;
  skitters[1].x = 8; skitters[1].y = 5; skitters[1].hp = 9; skitters[1].burning = 2;
  place(game, 'stinger', 9, 2, 11);
  place(game, 'hexer', 9, 4, 17);
  game.setActive('knight');
  state.hover = { x: 5, y: 3 };
  state.cursor = { x: 5, y: 3 };
  state.banner = null;
  return state;
}

// FRAME TWO (peak action): Wren's arrow pins the Skitter into the Brute
// on the black ice; the Brute slides off the ice into the chasm. This
// frame is the real resolved state of that strike — floats, banner,
// health bars and landing tiles all came out of resolveStrike. The
// action sits mid-board so the banner never covers the damage floats.
function stageIceChain(game) {
  const { state } = game;
  game.loadLevel(1);
  state.round = 3;
  state.kills = 1;
  // The ford froze solid this round: ice runs right up to a chasm lip
  // that cracked open at (8,4).
  state.tiles[4][6] = 'I';
  state.tiles[4][7] = 'I';
  state.tiles[4][8] = 'O';
  place(game, 'archer', 3, 4, 16);
  place(game, 'knight', 3, 3, 21);
  place(game, 'pyro', 2, 6, 13);
  place(game, 'frostmender', 1, 5, 21);
  place(game, 'lancer', 1, 3, 20);
  const skitters = state.units.filter((u) => u.cls === 'skitter');
  skitters[0].x = 5; skitters[0].y = 4; skitters[0].hp = 14;
  skitters[1].x = 8; skitters[1].y = 6; skitters[1].hp = 14;
  const brutes = state.units.filter((u) => u.cls === 'brute');
  brutes[0].x = 6; brutes[0].y = 4; brutes[0].hp = 26;
  brutes[1].x = 8; brutes[1].y = 5; brutes[1].hp = 18;
  place(game, 'hexer', 9, 3, 12);
  place(game, 'stinger', 9, 4, 16);
  game.setActive('archer');
  // Resolve the real strike: 7 hit + crash 3 + crash 3 + chasm 12 = 25.
  game.strike('archer', 'skitter');
  state.hasActed = true;
  state.banner = {
    text: 'CHAIN SHOVE ×2!',
    sub: 'Crash, ice slide, chasm fall — 25 damage from one arrow.',
    until: state.time + 999,
  };
  state.hover = { x: 8, y: 4 };
  state.cursor = { x: 8, y: 4 };
  return state;
}

// FRAME THREE: Bram east of the Warden, one shove feeds him the chasm —
// the boss barely budges, so the preview promises exactly one tile and
// +12 fall damage.
function stageWardenShove(game) {
  const { state } = game;
  game.loadLevel(2);
  state.round = 4;
  state.kills = 3;
  place(game, 'knight', 7, 3, 17);
  place(game, 'warden', 6, 3, 41);
  place(game, 'archer', 1, 1, 14);
  place(game, 'pyro', 2, 4, 11);
  place(game, 'frostmender', 2, 5, 18);
  place(game, 'lancer', 3, 1, 20);
  place(game, 'brute', 8, 1, 12);
  place(game, 'hexer', 9, 3, 9);
  place(game, 'stinger', 8, 5, 16);
  place(game, 'skitter', 6, 5, 7);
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
