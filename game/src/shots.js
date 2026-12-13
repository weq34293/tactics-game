// Staged screenshot scenes (?shot=cover|chain|boss|victory). Each one is a
// real mid-battle state built through the game's own loaders — worn-down
// health bars, burning foes, a live damage preview — never a mock-up.
// Cover first: the shove-into-fire plan reads in one glance.

export function stageShot(name, game) {
  const { state } = game;
  if (name === 'chain') return stageIgniteChain(game);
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

function stageCover(game) {
  const { state } = game;
  game.loadLevel(0);
  state.round = 2;
  state.kills = 1;
  // A stepping stone in the ford puts Bram beside the brute, fire behind it.
  state.tiles[3][5] = '.';
  place(game, 'knight', 5, 3, 24);
  place(game, 'archer', 1, 1, 20);
  place(game, 'pyro', 3, 4, 15);
  place(game, 'frostmender', 2, 5, 21);
  place(game, 'lancer', 3, 1, 18);
  const brute = place(game, 'brute', 6, 3, 19);
  brute.soaked = false;
  place(game, 'stinger', 9, 2, 11);
  place(game, 'hexer', 9, 4, 17);
  const skitters = state.units.filter((u) => u.cls === 'skitter');
  skitters[0].x = 7; skitters[0].y = 1; skitters[0].hp = 9; skitters[0].burning = 2;
  skitters[1].x = 8; skitters[1].y = 5; skitters[1].hp = 14;
  game.setActive('knight');
  state.hover = { x: 6, y: 3 };
  state.cursor = { x: 6, y: 3 };
  state.banner = null;
  return state;
}

function stageIgniteChain(game) {
  const { state } = game;
  game.loadLevel(0);
  state.round = 3;
  state.kills = 2;
  // Pyra has set the east bank alight; three foes burn in the chain.
  for (const [x, y] of [[7, 2], [8, 2], [7, 3], [8, 3], [7, 4], [8, 4], [6, 4]]) {
    state.tiles[y][x] = '*';
  }
  state.tiles[4][5] = '.';
  place(game, 'pyro', 5, 4, 13);
  place(game, 'knight', 4, 3, 21);
  place(game, 'archer', 1, 1, 16);
  place(game, 'frostmender', 2, 5, 21);
  place(game, 'lancer', 4, 1, 24);
  const brute = place(game, 'brute', 7, 3, 8);
  brute.burning = 2;
  const hexer = place(game, 'hexer', 8, 4, 6);
  hexer.burning = 2;
  place(game, 'stinger', 9, 2, 11);
  const skitters = state.units.filter((u) => u.cls === 'skitter');
  skitters[0].x = 7; skitters[0].y = 4; skitters[0].hp = 5; skitters[0].burning = 2;
  skitters[1].hp = 0;
  game.setActive('pyro');
  state.abilityMode = true;
  state.hover = { x: 7, y: 3 };
  state.cursor = { x: 7, y: 3 };
  state.banner = {
    text: 'IGNITE! 🔥',
    sub: 'The grass itself is a weapon — fire spreads every round.',
    until: state.time + 999,
  };
  game.addFloat(7, 3, 'IGNITE -5', '#ff7a45');
  game.addFloat(9, 4, 'BURNING!', '#ffb703');
  game.burst(7, 3, '#ff7a1a', 26);
  game.burst(8, 4, '#ffd23f', 18);
  return state;
}

function stageWardenShove(game) {
  const { state } = game;
  game.loadLevel(2);
  state.round = 4;
  state.kills = 3;
  // Bram stands east of the Warden: one shove feeds him the chasm.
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
