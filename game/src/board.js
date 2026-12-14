// Board queries: terrain lookup, movement ranges (Dijkstra over terrain
// costs), attack ranges (Manhattan ring, highland extends it) and the
// initiative queue that drives the turn-order strip.

import { CLASSES, COLS, ROWS, TERRAIN, key, manhattan, tileElevation } from './config.js';

export { tileElevation };

export function terrainAt(state, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return '#';
  return state.tiles[y][x];
}

export function setTerrain(state, x, y, code) {
  state.tiles[y][x] = code;
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Powder kegs are physical bodies: they occupy their tile, block movement
// for both sides, and wait for someone to be shoved into them (combat.js
// owns the detonation).
export function kegAt(state, x, y) {
  return (state.kegs || []).find((k) => k.x === x && k.y === y) || null;
}

export function livingUnits(state, side) {
  return state.units.filter((u) => u.hp > 0 && (!side || u.side === side));
}

// Dijkstra flood from the unit: every tile it can end its move on, with the
// path cost. Enemies block passage; allies can be passed but not landed on;
// walls and the chasm are impassable on foot (you only enter by being shoved).
export function moveRange(state, unit) {
  const cls = CLASSES[unit.cls];
  const budget = unit.frozen ? 0 : cls.move;
  const cost = new Map([[key(unit.x, unit.y), 0]]);
  const cameFrom = new Map();
  const frontier = [{ x: unit.x, y: unit.y, c: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.c - b.c);
    const cur = frontier.shift();
    if (cur.c > cost.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const groundCost = TERRAIN[terrainAt(state, nx, ny)].moveCost;
      if (groundCost >= 99) continue;
      if (kegAt(state, nx, ny)) continue;
      // Terraces are real: climbing a level costs an extra move point,
      // descending is free — take the ridge, then shove them off it.
      const climb = Math.max(0, tileElevation(state, nx, ny) - tileElevation(state, cur.x, cur.y));
      const step = groundCost + climb;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const nc = cur.c + step;
      if (nc > budget) continue;
      if (nc < (cost.get(key(nx, ny)) ?? Infinity)) {
        cost.set(key(nx, ny), nc);
        cameFrom.set(key(nx, ny), key(cur.x, cur.y));
        frontier.push({ x: nx, y: ny, c: nc });
      }
    }
  }
  const tiles = [];
  for (const [k, c] of cost) {
    const [x, y] = k.split(',').map(Number);
    if (unitAt(state, x, y) && !(x === unit.x && y === unit.y)) continue;
    tiles.push({ x, y, cost: c });
  }
  return { tiles, cost, cameFrom };
}

export function pathTo(range, unit, tx, ty) {
  const path = [];
  let k = key(tx, ty);
  while (k && k !== key(unit.x, unit.y)) {
    const [x, y] = k.split(',').map(Number);
    path.unshift({ x, y });
    k = range.cameFrom.get(k);
  }
  return path;
}

// Attack ring from a position: tiles between rangeMin and rangeMax away.
// Standing on highland stretches the far edge by one.
export function attackRangeFrom(state, unit, fromX, fromY) {
  const cls = CLASSES[unit.cls];
  const bonus = tileElevation(state, fromX, fromY) >= 2 && cls.rangeMax > 1 ? 1 : 0;
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - fromX) + Math.abs(y - fromY);
      if (d >= cls.rangeMin && d <= cls.rangeMax + bonus) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function canAttackFrom(state, unit, fromX, fromY, target) {
  const cls = CLASSES[unit.cls];
  const bonus = tileElevation(state, fromX, fromY) >= 2 && cls.rangeMax > 1 ? 1 : 0;
  const d = manhattan({ x: fromX, y: fromY }, target);
  return d >= cls.rangeMin && d <= cls.rangeMax + bonus;
}

// Initiative: fastest first, heroes win ties. The queue is rebuilt each
// round; the HUD strip shows the next eight activations.
export function buildTurnQueue(state) {
  return livingUnits(state)
    .slice()
    .sort((a, b) => {
      const bySpeed = CLASSES[b.cls].speed - CLASSES[a.cls].speed;
      if (bySpeed !== 0) return bySpeed;
      if (a.side !== b.side) return a.side === 'hero' ? -1 : 1;
      return a.id - b.id;
    })
    .map((u) => u.id);
}

export function nextActivations(state, count) {
  const out = [];
  let idx = state.queueIndex;
  let guard = 0;
  while (out.length < count && guard < 200) {
    guard++;
    if (idx >= state.queue.length) idx = 0;
    const unit = state.units.find((u) => u.id === state.queue[idx]);
    idx++;
    if (unit && unit.hp > 0) out.push(unit);
  }
  return out;
}
