// Combat resolution: the damage preview the player reads before committing,
// the shove that follows every hit, and the hazard chain — fire burns,
// water soaks, ice slides, walls crush, the chasm swallows.
//
// CHAIN SHOVE (v2): a shoved body that slams into another body does not
// stop. Both take crash damage, the struck body is shoved onward with the
// remaining momentum (into fire, across ice, down the chasm, or into a
// third body), and the first body follows through into the vacated tile.
// One good shove can domino two or three foes into the terrain. The
// preview simulates the whole chain exactly, segment by segment, so the
// card can promise "CHAIN x2 — 26 total" and the strike delivers it.

import { CLASSES, TERRAIN } from './config.js';
import { setTerrain, terrainAt, unitAt } from './board.js';

export const CRASH_DAMAGE = 3;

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

// Walk the shove without applying it: every body it moves, where each one
// ends up, and what the ground and the collisions do to each of them.
// Pure (virtual positions only), so preview and resolution always agree.
//
// Returns segments in the order bodies start moving; segment[0] is the
// primary target. Each segment: { unitId, cls, side, fromX, fromY, endX,
// endY, damage, notes, status }. `hazardDamage` is the chain-wide extra
// damage beyond the strike itself; `chain` counts the bodies shoved.
export function simulateShove(state, attacker, target, distance) {
  const dir = shoveDirection(attacker, target);
  // Virtual positions, so a body already dominoed is found where it fell.
  const virtual = new Map();
  const posOf = (unit) => virtual.get(unit.id) || { x: unit.x, y: unit.y };
  const occupantAt = (x, y) => {
    for (const unit of state.units) {
      if (unit.hp <= 0) continue;
      const p = posOf(unit);
      if (p.x === x && p.y === y) return unit;
    }
    return null;
  };

  const segments = [];
  const inChain = new Set();

  // Push one body `steps` tiles along dir. Collisions recurse: the body
  // in the way takes the remaining momentum first, then this body follows
  // through if the tile cleared. Returns this body's segment.
  function pushBody(unit, steps) {
    const start = posOf(unit);
    const seg = {
      unitId: unit.id, cls: unit.cls, side: unit.side,
      fromX: start.x, fromY: start.y, endX: start.x, endY: start.y,
      damage: 0, notes: [], status: null,
    };
    segments.push(seg);
    inChain.add(unit.id);
    // The Warden is a mountain: he only ever moves one tile per shove,
    // even when a dominoed ally crashes into him.
    if (unit.cls === 'warden') steps = Math.min(steps, 1);
    let { x, y } = start;
    let slid = false;
    let fell = false;
    while (steps > 0 && !fell) {
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      const ground = terrainAt(state, nx, ny);
      if (ground === '#') {
        seg.damage += 3;
        seg.notes.push('CRUSH +3');
        break;
      }
      const occupant = occupantAt(nx, ny);
      if (occupant && occupant.id !== attacker.id) {
        if (inChain.has(occupant.id)) {
          // Pile-up: the body ahead already dominoed and stopped short
          // (chasm lip, wall). This body just thuds in behind it.
          break;
        }
        // CHAIN SHOVE: crash damage both ways, momentum transfers.
        seg.damage += CRASH_DAMAGE;
        seg.notes.push(`CRASH +${CRASH_DAMAGE}`);
        const struck = pushBody(occupant, steps);
        struck.damage += CRASH_DAMAGE;
        struck.notes.unshift(`CRASH +${CRASH_DAMAGE}`);
        const struckPos = posOf(occupant);
        if (struckPos.x === nx && struckPos.y === ny) {
          break; // Nowhere for either body to go: a two-body pile-up.
        }
        // Follow through into the vacated tile, then keep any momentum
        // the crash did not spend.
        x = nx;
        y = ny;
        steps--;
        const landed = terrainAt(state, x, y);
        if (landed === '*' && seg.status !== 'burning') {
          seg.damage += 6;
          seg.status = 'burning';
          seg.notes.push('INTO THE FIRE +6');
        }
        if (landed === 'O') {
          seg.damage += 12;
          seg.notes.push('CHASM FALL +12');
          fell = true;
        }
        if (steps === 0 && landed === 'I' && !slid && !fell) {
          slid = true;
          steps = 1;
          seg.notes.push('ICE SLIDE');
        }
        continue;
      }
      x = nx;
      y = ny;
      steps--;
      if (ground === '*' && seg.status !== 'burning') {
        seg.damage += 6;
        seg.status = 'burning';
        seg.notes.push('INTO THE FIRE +6');
      }
      if (ground === 'O') {
        seg.damage += 12;
        seg.notes.push('CHASM FALL +12');
        fell = true;
        break;
      }
      if (ground === 'I' && steps === 0 && !slid) {
        slid = true;
        steps = 1;
        seg.notes.push('ICE SLIDE');
      }
    }
    seg.endX = x;
    seg.endY = y;
    virtual.set(unit.id, { x, y });
    const landing = terrainAt(state, x, y);
    if (landing === '~' && seg.status !== 'burning') {
      seg.status = 'soaked';
      seg.notes.push('SOAKED: next hit +4');
    }
    return seg;
  }

  const primary = pushBody(target, distance);
  const hazardDamage = segments.reduce((sum, s) => sum + s.damage, 0);
  const notes = [];
  if (segments.length >= 2) notes.push(`CHAIN ×${segments.length}`);
  for (const seg of segments) {
    for (const note of seg.notes) {
      if (!notes.includes(note)) notes.push(note);
    }
  }
  return {
    endX: primary.endX, endY: primary.endY,
    hazardDamage, notes, status: primary.status, dir,
    chain: segments.length, segments,
  };
}

// The full preview shown in the side panel: damage, hit chance with its
// reason, the whole shove chain with per-body damage, and whether the
// primary target (or anyone in the chain) dies.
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
  const primarySeg = shove.segments[0];
  const chainKills = shove.segments.filter((seg, i) => {
    const unit = state.units.find((u) => u.id === seg.unitId);
    if (!unit) return false;
    const dealt = seg.damage + (i === 0 ? damage : 0);
    return dealt >= unit.hp + (unit.shield || 0);
  }).length;
  return {
    damage, hitChance, shove, total, reasons, chainKills,
    kills: damage + primarySeg.damage >= target.hp + (target.shield || 0),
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

// Move every body in a simulated shove to its landing tile, then settle
// each segment's crash/hazard damage and status. Shared by strikes and
// by Arrow Rain, so chain shoves work everywhere a shove happens.
export function applyShoveSegments(state, shove) {
  for (const seg of shove.segments) {
    const unit = state.units.find((u) => u.id === seg.unitId);
    if (!unit) continue;
    if (seg.endX !== unit.x || seg.endY !== unit.y) {
      unit.slideFrom = { x: unit.x, y: unit.y, t: 0 };
      unit.x = seg.endX;
      unit.y = seg.endY;
    }
  }
  for (const seg of shove.segments) {
    const unit = state.units.find((u) => u.id === seg.unitId);
    if (!unit) continue;
    if (seg.damage > 0 && unit.hp > 0) {
      const label = seg.notes.find((n) => n.includes('+')) || `-${seg.damage}`;
      applyDamage(state, unit, seg.damage, label, '#ff8c42');
      // One extra float per body, the most dramatic note wins the slot:
      // a chasm fall outranks an ice slide.
      const extra = seg.notes
        .filter((n) => n !== label && !n.startsWith('SOAKED'))
        .sort((a, b) => notePriority(b) - notePriority(a));
      if (extra.length && unit.hp > 0) pushFloat(state, unit, extra[0], '#ffd166');
    } else if (seg.notes.length && unit.hp > 0) {
      pushFloat(state, unit, seg.notes[0], '#ff8c42');
    }
    if (seg.status === 'burning') unit.burning = 2;
    if (seg.status === 'soaked') {
      unit.soaked = true;
      unit.burning = 0;
    }
  }
}

// Resolve one strike: roll to hit, apply damage, then run the shove
// chain (a corpse slides too — the ground does not care, and neither
// does the body it crashes into).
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
  applyShoveSegments(state, preview.shove);
  if (preview.shove.chain >= 2) {
    state.banner = {
      text: `CHAIN SHOVE ×${preview.shove.chain}!`,
      sub: preview.chainKills > 0
        ? `Dominoed into the terrain — ${preview.total} damage, ${preview.chainKills} down!`
        : `Bodies domino into the terrain — ${preview.total} damage from one hit.`,
      until: state.time + 1.5,
    };
  } else if (preview.kills && target.hp <= 0) {
    state.banner = {
      text: preview.shove.notes.length ? 'HAZARD KILL!' : 'KILL!',
      sub: preview.shove.notes.length
        ? preview.shove.notes.join(' · ')
        : `${CLASSES[target.cls].name} is down.`,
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

function notePriority(note) {
  if (note.includes('CHASM')) return 4;
  if (note.includes('FIRE')) return 3;
  if (note.includes('CRUSH')) return 2;
  if (note.includes('ICE')) return 1;
  return 0;
}

export function pushFloat(state, at, text, color) {
  // Rise stacks without wrapping, so a five-float chain shove fans out
  // vertically instead of printing every label on the same line.
  state.floats.push({
    x: at.x, y: at.y, text, color,
    born: state.time, life: 1.6, rise: Math.min(4, state.floats.length),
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
