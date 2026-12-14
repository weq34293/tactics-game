// Staged screenshot scenes (?shot=cover|chain|boss|victory). Each one is
// a real mid-battle state built through the game's own loaders — worn
// health bars, burning foes, a live preview, frames resolved through the
// actual strike code — never a mock-up. The set tells one story: the
// cover is the impact instant of a chain shove into powder kegs, frame
// two lands the domino on black ice, frame three feeds the Warden his
// chasm, frame four is the payoff.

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

// COVER (impact frame, not a preview diagram): Wren's arrow has just
// dominoed the Brute into the Skitter and the Skitter into a powder
// keg; the first barrel blew both back through each other and
// chain-detonated the second into the Hexer and Stinger. Fireballs,
// flying bodies, speed lines and huge damage floats are all live state
// from resolveStrike; the panel keeps the exact preview that promised
// it — KEG x2 · CHAIN x4, 40 total.
function stageCover(game) {
  const { state } = game;
  game.loadLevel(0);
  state.round = 2;
  state.kills = 1;
  // Stepping stones in the ford; the keg lane is cleared of fire so the
  // barrels — not the terrain — own the frame.
  state.tiles[3][4] = '.';
  state.tiles[3][5] = '.';
  state.tiles[3][7] = '.';
  state.tiles[2][7] = '.';
  state.kegs = [
    { id: 201, x: 6, y: 3 },
    { id: 202, x: 7, y: 3 },
    { id: 203, x: 9, y: 6 },
  ];
  place(game, 'archer', 1, 3, 20);
  place(game, 'knight', 2, 5, 24);
  place(game, 'pyro', 3, 6, 15);
  place(game, 'frostmender', 1, 5, 21);
  place(game, 'lancer', 2, 2, 18);
  place(game, 'brute', 4, 3, 19);
  const skitters = state.units.filter((u) => u.cls === 'skitter');
  skitters[0].x = 5; skitters[0].y = 3; skitters[0].hp = 14;
  skitters[1].x = 9; skitters[1].y = 5; skitters[1].hp = 9; skitters[1].burning = 2;
  place(game, 'stinger', 7, 2, 11);
  place(game, 'hexer', 8, 3, 17);
  game.setActive('archer');
  const archer = game.unitByClass('archer');
  const brute = game.unitByClass('brute');
  const preview = game.previewStrike(archer, brute);
  game.strike('archer', 'brute');
  state.stagedPreview = { preview, target: brute };
  state.hasActed = true;
  state.hasMoved = true;
  state.banner = {
    text: '💥 KEG ×2 · CHAIN ×4!',
    sub: 'One arrow, two barrels — 40 damage.',
    until: state.time + 999,
  };
  state.hover = null;
  state.cursor = { x: 1, y: 3 };
  return state;
}

// FRAME TWO (peak action): Wren's arrow pins the Skitter into the Brute
// on the black ice; the Brute slides off the ice into the chasm. This
// frame is the real resolved state of that strike — floats, banner,
// health bars and landing tiles all came out of resolveStrike. A keg
// waits by the Stinger: the next domino is already loaded.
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
  // Kegs flank the action without sitting in the ice lane itself.
  state.kegs = [
    { id: 201, x: 9, y: 2 },
    { id: 202, x: 5, y: 6 },
  ];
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
  state.hasMoved = true;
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
// +12 fall damage. Kegs flank the crown: the blast route is loaded too.
function stageWardenShove(game) {
  const { state } = game;
  game.loadLevel(2);
  state.round = 4;
  state.kills = 3;
  state.kegs = [
    { id: 202, x: 8, y: 2 },
    { id: 203, x: 9, y: 5 },
  ];
  place(game, 'knight', 7, 3, 17);
  place(game, 'warden', 6, 3, 41);
  place(game, 'archer', 1, 1, 14);
  place(game, 'pyro', 1, 4, 11);
  place(game, 'frostmender', 2, 5, 18);
  place(game, 'lancer', 3, 1, 20);
  place(game, 'brute', 9, 1, 12);
  place(game, 'hexer', 9, 3, 9);
  place(game, 'stinger', 8, 5, 16);
  place(game, 'skitter', 6, 5, 7);
  const knight = game.unitByClass('knight');
  knight.shield = 8;
  game.setActive('knight');
  state.hasMoved = true;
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
