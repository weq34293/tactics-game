// Combat resolution: the damage preview the player reads before committing,
// the shove that follows every hit, and the hazard chain — fire burns,
// water soaks, ice slides, walls crush, the chasm swallows. The preview
// computes the exact same numbers the strike will use, so a miss always
// has a readable reason (pinewood cover, mostly).

import { CLASSES, TERRAIN } from './config.js';
import { setTerrain, terrainAt, unitAt } from './board.js';

export function shoveDirection(attacker, target) {
  const dx = target.x - attacker.x;
  const dy = target.y - attacker.y;
  if (Math.abs(dx) >= Math.abs(dy)) return { dx: Math.sign(dx) || 1, dy: 0 };
  return { dx: 0, dy: Math.sign(dy) || 1 };
}

export function effectiveShove(state, attacker) {
  const cls = CLASSES[attacker.cls];
  let shove = cls.shove;
  if (attacker.cls === 'lancer' && attacker.movedTiles >= 3) shove = 2;
  return shove;
}

// Walk the shove without applying it: where the target ends up and what the
// ground does to it on the way. Pure, so preview and resolution agree.
export function simulateShove(state, attacker, target, distance) {
  const dir = shoveDirection(attacker, target);
  let x = target.x;
  let y = target.y;
  let hazardDamage = 0;
  const notes = [];
  let steps = distance;
  let status = null;
  // The Warden is a mountain: he only ever moves one tile per shove.
  if (target.cls === 'warden') steps = Math.min(steps, 1);
  let slid = false;
  while (steps > 0) {
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    const ground = terrainAt(state, nx, ny);
    const occupant = unitAt(state, nx, ny);
    if (ground === '#') {
      hazardDamage += 3;
      notes.push('CRUSH +3');
      break;
    }
    if (occupant) {
      hazardDamage += 3;
      notes.push('SLAM +3');
      break;
    }
    x = nx;
    y = ny;
    steps--;
    if (ground === '*' && status !== 'burning') {
      hazardDamage += 6;
      status = 'burning';
      notes.push('INTO THE FIRE +6');
    }
    if (ground === 'O') {
      hazardDamage += 12;
      notes.push('CHASM FALL +12');
      break;
    }
    if (ground === 'I' && steps === 0 && !slid) {
      slid = true;
      steps = 1;
      notes.push('ICE SLIDE');
    }
  }
  const landing = terrainAt(state, x, y);
  if (landing === '~' && status !== 'burning') {
    status = 'soaked';
    notes.push('SOAKED: next hit +4');
  }
  return { endX: x, endY: y, hazardDamage, notes, status, dir };
}

// The full preview shown in the side panel: damage, hit chance with its
// reason, shove destination and hazard bonus, and whether it kills.
export function previewStrike(state, attacker, target) {
  const cls = CLASSES[attacker.cls];
  const targetGround = TERRAIN[terrainAt(state, target.x, target.y)];
  let damage = cls.damage;
  const reasons = [];
  if (terrainAt(state, attacker.x, attacker.y) === 'H') {
    damage += 2;
    reasons.push('highland +2');
  }
  if (attacker.cls === 'lancer' && attacker.movedTiles >= 3) {
    damage += 4;
    reasons.push('CHARGE +4');
  }
  if (target.soaked) {
    damage += 4;
    reasons.push('soaked +4');
  }
  if (targetGround.cover) {
    damage -= targetGround.cover;
    reasons.push('pinewood cover -2');
  }
  damage = Math.max(1, damage);
  let hitChance = cls.hit - (targetGround.cover ? 25 : 0);
  hitChance = Math.max(35, Math.min(100, hitChance));
  const shove = simulateShove(state, attacker, target, effectiveShove(state, attacker));
  const total = damage + shove.hazardDamage;
  return {
    damage, hitChance, shove, total, reasons,
    kills: total >= target.hp + (target.shield || 0),
    coverNote: targetGround.cover ? 'Pinewood: -25% to hit' : '',
  };
}

export function applyDamage(state, unit, amount, label, color) {
  let left = amount;
  if (unit.shield > 0) {
    const absorbed = Math.min(unit.shield, left);
    unit.shield -= absorbed;
    left -= absorbed;
    if (absorbed > 0) pushFloat(state, unit, `SHIELD -${absorbed}`, '#9fd8ff');
  }
  unit.hp -= left;
  pushFloat(state, unit, label || `-${amount}`, color || '#ffd166');
  spawnBurst(state, unit, color || '#ffd166', 10);
  if (unit.hp <= 0) {
    unit.hp = 0;
    state.kills += unit.side === 'enemy' ? 1 : 0;
    pushFloat(state, unit, 'DOWN!', '#ffffff');
    spawnBurst(state, unit, '#ffffff', 22);
  }
  return left;
}

// Resolve one strike: roll to hit, apply damage, then shove the survivor
// (or the corpse slides too — the ground does not care).
export function resolveStrike(state, attacker, target, opts = {}) {
  const preview = previewStrike(state, attacker, target);
  const roll = state.random() * 100;
  if (!opts.guaranteed && roll >= preview.hitChance) {
    pushFloat(state, target, 'MISS — pinewood cover', '#cbd5e1');
    state.banner = { text: 'MISS!', sub: 'The pines swallowed the shot.', until: state.time + 1.1 };
    return { hit: false, preview };
  }
  if (target.soaked) target.soaked = false;
  applyDamage(state, target, preview.damage, `-${preview.damage}`);
  const { endX, endY, hazardDamage, notes, status } = preview.shove;
  if (endX !== target.x || endY !== target.y) {
    target.slideFrom = { x: target.x, y: target.y, t: 0 };
    target.x = endX;
    target.y = endY;
  }
  if (hazardDamage > 0 && target.hp > 0) {
    applyDamage(state, target, hazardDamage, notes[0] || `-${hazardDamage}`, '#ff8c42');
  } else if (notes.length) {
    pushFloat(state, target, notes[0], '#ff8c42');
  }
  if (status === 'burning') target.burning = 2;
  if (status === 'soaked') {
    target.soaked = true;
    target.burning = 0;
  }
  if (preview.kills && target.hp <= 0) {
    state.banner = {
      text: notes.length ? 'HAZARD KILL!' : 'KILL!',
      sub: notes.length ? notes.join(' · ') : `${CLASSES[target.cls].name} is down.`,
      until: state.time + 1.4,
    };
  }
  return { hit: true, preview };
}

// Pyra / hexer ignite: blast damage plus grass catching fire in a plus.
export function igniteTile(state, cx, cy, damage, side) {
  let lit = 0;
  for (const [x, y] of [[cx, cy], [cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
    const ground = terrainAt(state, x, y);
    if (ground === '.' || ground === 'F') {
      setTerrain(state, x, y, '*');
      lit++;
    }
    if (ground === 'I') setTerrain(state, x, y, '~');
    const victim = unitAt(state, x, y);
    if (victim && victim.side !== side) {
      applyDamage(state, victim, damage, `IGNITE -${damage}`, '#ff7a45');
      victim.burning = 2;
    }
    spawnBurst(state, { x, y }, '#ff7a45', 8);
  }
  return lit;
}

// Fire spreads to one neighbouring grass tile at each round's end, and
// burning units take their tick at the start of their activation.
export function spreadFire(state) {
  const fires = [];
  state.tiles.forEach((row, y) => row.forEach((code, x) => {
    if (code === '*') fires.push({ x, y });
  }));
  for (const fire of fires) {
    if (state.random() < 0.35) continue;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const [dx, dy] = dirs[Math.floor(state.random() * 4)];
    if (terrainAt(state, fire.x + dx, fire.y + dy) === '.') {
      setTerrain(state, fire.x + dx, fire.y + dy, '*');
    }
  }
}

export function pushFloat(state, at, text, color) {
  state.floats.push({
    x: at.x, y: at.y, text, color,
    born: state.time, life: 1.5, rise: state.floats.length % 3,
  });
}

export function spawnBurst(state, at, color, count) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: at.x, y: at.y,
      vx: (state.random() - 0.5) * 3.2,
      vy: -state.random() * 3 - 0.5,
      born: state.time, life: 0.55 + state.random() * 0.4, color,
    });
  }
}
