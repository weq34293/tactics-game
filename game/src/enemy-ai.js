// Enemy brain: each foe scores every (move, target) pair by expected
// NET damage — chain shoves count too, so the ash band deliberately
// dominoes heroes into each other and into hazards, while a chain that
// would crash into its own allies is priced as the friendly fire it is.
// When advancing, foes also refuse to stand in a domino line: directly
// behind an ally with a hero lined up on the far side is where chain
// shoves are born, and the band has learned not to gift-wrap them.
//
// INTENT (v3): every foe telegraphs its next activation — target, exact
// previewed damage, move destination, keg shot included — computed by
// the same planner that will execute it. main.js stores these intents,
// renders the arrows and pills, and runEnemyActivation executes the
// stored plan instead of replanning, so the telegraph is a promise the
// AI keeps. Intents refresh after every hero action, so breaking a
// telegraph visibly rewrites it.

import { canAttackFrom, livingUnits, moveRange, terrainAt, tileElevation } from './board.js';
import { KEG_BLAST_DAMAGE, previewStrike, simulateExplosion } from './combat.js';

// Net value of a previewed strike for the enemy side: damage to heroes
// counts for, damage to fellow foes (chain friendly fire, keg blasts
// included — blast segments carry their side) counts against.
export function netChainValue(state, preview) {
  let net = preview.damage; // the primary target is always a hero here
  for (const seg of preview.shove.segments) {
    net += seg.side === 'hero' ? seg.damage : -seg.damage * 1.3;
  }
  return net;
}

// How exposed a tile is to being chain-shoved next hero turn: standing
// directly behind a fellow foe, with a hero aligned on the ally's far
// side within striking distance, means one shove dominoes through both.
export function dominoDanger(state, enemy, tile) {
  const heroes = livingUnits(state, 'hero');
  const allies = livingUnits(state, 'enemy').filter((u) => u.id !== enemy.id);
  let danger = 0;
  for (const ally of allies) {
    const dx = tile.x - ally.x;
    const dy = tile.y - ally.y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) continue;
    // A hero on the opposite side of the ally, same row/column, close
    // enough to strike the ally and start the domino into this tile.
    for (const hero of heroes) {
      const hx = ally.x - hero.x;
      const hy = ally.y - hero.y;
      const aligned = (hx !== 0 && Math.sign(hx) === dx && hy === 0)
        || (hy !== 0 && Math.sign(hy) === dy && hx === 0);
      if (aligned && Math.abs(hx) + Math.abs(hy) <= 3) danger += 9;
    }
    // Even without a lined-up hero, queueing directly behind an ally
    // near the heroes invites a chain; a small nudge to spread out.
    const nearHero = heroes.some(
      (h) => Math.abs(h.x - ally.x) + Math.abs(h.y - ally.y) <= 3,
    );
    if (nearHero) danger += 2.5;
  }
  // Standing with fire or the chasm at your back, facing the heroes,
  // is how shoves kill; price the backdrop.
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const behind = terrainAt(state, tile.x + dx, tile.y + dy);
    const heroAhead = heroes.some(
      (h) => Math.sign(h.x - tile.x) === -dx && Math.sign(h.y - tile.y) === -dy
        && Math.abs(h.x - tile.x) + Math.abs(h.y - tile.y) <= 3,
    );
    if (!heroAhead) continue;
    // A terrace edge at your back is a DROP waiting to happen.
    const fall = tileElevation(state, tile.x, tile.y)
      - tileElevation(state, tile.x + dx, tile.y + dy);
    if (fall > 0 && behind !== 'O') danger += fall * 3.5;
    if (behind === 'O') danger += 7;
    if (behind === '*') danger += 4;
    if (behind === '#') danger += 1.5;
  }
  return danger;
}

// How exposed a tile is to a powder keg: standing within blast radius is
// bad, worse when a hero can simply shoot the barrel, and worst when the
// tile sits in a shove lane with the keg at the foe's back — one hit then
// dominoes the foe into the barrel and the blast does the rest. The band
// has learned not to loiter next to its own powder.
export function kegDanger(state, enemy, tile) {
  const heroes = livingUnits(state, 'hero');
  let danger = 0;
  for (const keg of state.kegs || []) {
    const cheb = Math.max(Math.abs(tile.x - keg.x), Math.abs(tile.y - keg.y));
    if (cheb > 1) continue;
    danger += 10;
    if (heroes.some((h) => canAttackFrom(state, h, h.x, h.y, keg))) danger += 7;
    // Shove lane: hero, this tile, keg in a straight line.
    const dx = Math.sign(keg.x - tile.x);
    const dy = Math.sign(keg.y - tile.y);
    if ((dx === 0) !== (dy === 0)) {
      const lined = heroes.some((h) => {
        const hx = tile.x - h.x;
        const hy = tile.y - h.y;
        const aligned = (hx !== 0 && Math.sign(hx) === dx && hy === 0)
          || (hy !== 0 && Math.sign(hy) === dy && hx === 0);
        return aligned && Math.abs(hx) + Math.abs(hy) <= 3;
      });
      if (lined) danger += 9;
    }
  }
  return danger;
}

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
      let score = (netChainValue(state, preview) * preview.hitChance) / 100;
      if (preview.kills) score += 25;
      if (preview.shove.chain >= 2) score += 7 * (preview.shove.chain - 1);
      if (preview.shove.notes.length) score += 4;
      score -= tile.cost * 0.15;
      score -= dominoDanger(state, enemy, tile) * 0.6;
      score -= kegDanger(state, enemy, tile) * 0.8;
      if (terrainAt(state, tile.x, tile.y) === '*') score -= 8;
      if (!best || score > best.score) {
        best = { type: 'strike', moveTo: tile, targetId: hero.id, score };
      }
    }
    // Or shoot the barrel: a keg beside clustered heroes is worth more
    // than any single strike, and the blast chain is simulated exactly.
    // Standing in the radius yourself is priced as the self-blast it is.
    for (const keg of state.kegs || []) {
      if (!canAttackFrom(state, enemy, tile.x, tile.y, keg)) continue;
      const sim = simulateExplosion(state, [keg], enemy);
      let heroDamage = 0;
      let foeDamage = 0;
      let kills = 0;
      for (const seg of sim.segments) {
        if (seg.side === 'hero') {
          heroDamage += seg.damage;
          const victim = state.units.find((u) => u.id === seg.unitId);
          if (victim && seg.damage >= victim.hp + (victim.shield || 0)) kills++;
        } else if (seg.unitId !== enemy.id) {
          foeDamage += seg.damage;
        }
      }
      if (heroDamage < KEG_BLAST_DAMAGE) continue;
      let score = heroDamage - foeDamage * 1.3 + kills * 20;
      const selfInRadius = sim.kegEvents.some((event) => Math.max(
        Math.abs(tile.x - event.x), Math.abs(tile.y - event.y),
      ) <= 1);
      if (selfInRadius) score -= KEG_BLAST_DAMAGE * 1.3;
      score -= tile.cost * 0.15;
      score -= dominoDanger(state, enemy, tile) * 0.6;
      if (!best || score > best.score) {
        best = { type: 'keg', moveTo: tile, kegId: keg.id, score };
      }
    }
  }
  if (best) return best;

  // Nobody in reach: advance on the nearest hero, preferring cover and
  // highland, avoiding fire — and never gift-wrapping a domino line.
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
    score += tileElevation(state, tile.x, tile.y) * 1.6; // hold the terrace
    if (ground === '*') score -= 10;
    score -= dominoDanger(state, enemy, tile);
    score -= kegDanger(state, enemy, tile);
    if (score > bestScore) {
      bestScore = score;
      bestTile = tile;
    }
  }
  return { type: 'advance', moveTo: bestTile };
}


// The telegraph for one foe: its plan plus what the HUD needs to draw it —
// kind, target hero, exact previewed total damage, destination tile.
export function intentFor(state, enemy) {
  const plan = planEnemyActivation(state, enemy);
  const intent = {
    unitId: enemy.id, cls: enemy.cls, type: plan.type, plan,
    targetId: plan.targetId ?? null,
    moveTo: plan.moveTo ? { x: plan.moveTo.x, y: plan.moveTo.y } : null,
    damage: 0, chain: 1,
  };
  if (plan.type === 'strike') {
    const target = state.units.find((u) => u.id === plan.targetId);
    if (target) {
      const ghost = {
        ...enemy, x: plan.moveTo.x, y: plan.moveTo.y,
        movedTiles: plan.moveTo.cost || 0,
      };
      const preview = previewStrike(state, ghost, target);
      intent.damage = preview.total;
      intent.chain = preview.shove.chain;
      intent.kegCount = preview.kegCount;
    }
  } else if (plan.type === 'keg') {
    const keg = (state.kegs || []).find((k) => k.id === plan.kegId);
    if (keg) {
      intent.moveTo = { x: keg.x, y: keg.y };
      const sim = simulateExplosion(state, [keg], enemy);
      intent.damage = sim.segments
        .filter((seg) => seg.side === 'hero')
        .reduce((sum, seg) => sum + seg.damage, 0);
      intent.chain = sim.chain;
      intent.kegCount = sim.kegCount;
    }
  } else if (plan.type === 'slam') {
    intent.damage = plan.targets.length * 11;
    intent.targetId = plan.targets[0]?.id ?? null;
  } else if (plan.type === 'hexfire') {
    intent.moveTo = { x: plan.x, y: plan.y };
  }
  return intent;
}

export function computeIntents(state) {
  return livingUnits(state, 'enemy').map((enemy) => intentFor(state, enemy));
}
