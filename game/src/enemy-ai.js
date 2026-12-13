// Enemy brain: each foe scores every (move, target) pair by expected damage
// plus the hazard bonus of the shove it would cause, with a kill premium and
// a small penalty for ending its move standing in fire or beside three
// heroes. The ash band shoves back — that is the game.

import { canAttackFrom, livingUnits, moveRange, terrainAt } from './board.js';
import { previewStrike } from './combat.js';

export function planEnemyActivation(state, enemy) {
  const heroes = livingUnits(state, 'hero');
  if (!heroes.length) return { type: 'wait' };

  // Hexers and the Warden open with their area abilities when they pay off.
  if (enemy.cls === 'warden') {
    const adjacent = heroes.filter(
      (h) => Math.abs(h.x - enemy.x) + Math.abs(h.y - enemy.y) === 1,
    );
    if (adjacent.length >= 2) return { type: 'slam', targets: adjacent };
  }
  if (enemy.cls === 'hexer' && enemy.abilityReadyRound <= state.round) {
    const clustered = heroes.find((h) =>
      heroes.some((o) => o !== h && Math.abs(o.x - h.x) + Math.abs(o.y - h.y) <= 1));
    if (clustered && Math.abs(clustered.x - enemy.x) + Math.abs(clustered.y - enemy.y) <= 4) {
      return { type: 'hexfire', x: clustered.x, y: clustered.y };
    }
  }

  const range = moveRange(state, enemy);
  let best = null;
  for (const tile of range.tiles) {
    for (const hero of heroes) {
      if (!canAttackFrom(state, enemy, tile.x, tile.y, hero)) continue;
      // Preview from the candidate tile without mutating the real unit.
      const ghost = { ...enemy, x: tile.x, y: tile.y, movedTiles: tile.cost };
      const preview = previewStrike(state, ghost, hero);
      let score = (preview.total * preview.hitChance) / 100;
      if (preview.kills) score += 25;
      if (preview.shove.notes.length) score += 6;
      score -= tile.cost * 0.15;
      if (terrainAt(state, tile.x, tile.y) === '*') score -= 8;
      if (!best || score > best.score) {
        best = { type: 'strike', moveTo: tile, targetId: hero.id, score };
      }
    }
  }
  if (best) return best;

  // Nobody in reach: advance on the nearest hero, preferring cover and
  // highland, avoiding fire.
  let bestTile = { x: enemy.x, y: enemy.y, cost: 0 };
  let bestScore = -Infinity;
  for (const tile of range.tiles) {
    const nearest = Math.min(
      ...heroes.map((h) => Math.abs(h.x - tile.x) + Math.abs(h.y - tile.y)),
    );
    let score = -nearest * 3 - tile.cost * 0.1;
    const ground = terrainAt(state, tile.x, tile.y);
    if (ground === 'F') score += 2;
    if (ground === 'H') score += 2;
    if (ground === '*') score -= 10;
    if (score > bestScore) {
      bestScore = score;
      bestTile = tile;
    }
  }
  return { type: 'advance', moveTo: bestTile };
}
