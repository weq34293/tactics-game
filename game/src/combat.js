// Combat resolution: the damage preview the player reads before committing,
// the shove that follows every hit, and the hazard chain — fire burns,
// water soaks, ice slides, walls crush, the chasm swallows.
//
// CHAIN SHOVE (v2): a shoved body that slams into another body does not
// stop. Both take crash damage, the struck body is shoved onward with the
// remaining momentum (into fire, across ice, down the chasm, or into a
// third body), and the first body follows through into the vacated tile.
//
// POWDER KEG (v3): barrels sit on the map as physical bodies. A shoved foe
// that crashes into a keg — or a keg shot, ignited, rained on or pierced —
// detonates it: every unit within one tile (friend or foe) takes blast
// damage and is shoved one tile directly away from the barrel, into
// hazards, into other bodies (crash chain), or into the next keg, which
// detonates in turn. One arrow can domino two foes into a keg, blow both
// back through each other, and chain-detonate the second barrel into the
// back line. The preview simulates the whole thing exactly — shove,
// crashes, blasts, blast shoves, chain detonations — segment by segment,
// so the card can promise "KEG x2 · CHAIN x4 — 40 total" and the strike
// delivers precisely that. Preview and resolution share one simulator;
// there is no second, approximate code path to drift.
//
// HEIGHT (v3): terraces are rules. Striking downhill adds +3 damage per
// level of elevation advantage (uphill strikes lose 2 per level), and a
// shoved or blasted body that falls to a lower terrace takes DROP +4
// per level — dominoing a foe off the ridge into a keg in the basin is
// the cover play. The chasm's own +12 already prices its fall, so drops
// into it don't stack.

import { CLASSES, DROP_PER_LEVEL, HIGH_GROUND_PER_LEVEL, TERRAIN, UPHILL_PER_LEVEL, tileElevation } from './config.js';
import { kegAt, setTerrain, terrainAt, unitAt } from './board.js';

export const CRASH_DAMAGE = 3;
export const KEG_BLAST_DAMAGE = 7;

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

// The one simulator behind every preview and every resolution. It walks
// virtual positions only — real units and kegs never move — so a preview
// is pure, and applying its segments afterwards reproduces it exactly.
//
// Segments aggregate per unit in the order bodies first get involved:
// { unitId, cls, side, fromX, fromY, endX, endY, damage, notes, status,
//   phase } where phase is 'shove' for the domino proper and 'blast' for
// bodies first moved by an explosion. `hazardDamage` is all damage beyond
// the strike itself (crashes, terrain, blasts, friendly fire included);
// `kegDamage` is the blast portion of it; `chain` counts the bodies the
// shove and the blasts moved or hurt, attacker excluded.
function createSimulation(state, attacker) {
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
  // Virtual kegs: a barrel that detonates in the simulation is gone for
  // the rest of it, exactly as it will be in the real resolution.
  const kegsAlive = new Map((state.kegs || []).map((k) => [k.id, { ...k }]));
  const kegAtVirtual = (x, y) => {
    for (const keg of kegsAlive.values()) {
      if (keg.x === x && keg.y === y) return keg;
    }
    return null;
  };

  const segments = [];
  const segByUnit = new Map();
  const kegEvents = [];
  const explosionQueue = [];
  let kegDamage = 0;

  function segmentFor(unit, phase) {
    let seg = segByUnit.get(unit.id);
    if (!seg) {
      const start = posOf(unit);
      seg = {
        unitId: unit.id, cls: unit.cls, side: unit.side,
        fromX: start.x, fromY: start.y, endX: start.x, endY: start.y,
        damage: 0, notes: [], status: null, phase, firePaid: false,
      };
      segByUnit.set(unit.id, seg);
      segments.push(seg);
    }
    return seg;
  }

  function note(seg, text) {
    if (!seg.notes.includes(text)) seg.notes.push(text);
  }

  function queueExplosion(keg) {
    if (!kegsAlive.has(keg.id)) return;
    kegsAlive.delete(keg.id);
    kegEvents.push({ id: keg.id, x: keg.x, y: keg.y });
    explosionQueue.push({ x: keg.x, y: keg.y });
  }

  // Push one body `steps` tiles along dir. Collisions recurse: the body
  // in the way takes the remaining momentum first, then this body follows
  // through if the tile cleared. A keg in the way does not move — it
  // detonates (queued; blasts resolve after the domino that lit them, so
  // the crashing body is still standing next to the barrel when it goes
  // off, which is the whole point). `inTree` stops pile-up cycles within
  // one push tree; a later blast may legitimately shove the same body
  // again, so each top-level push starts a fresh tree.
  function pushBody(unit, steps, dir, phase, inTree = new Set()) {
    const seg = segmentFor(unit, phase);
    inTree.add(unit.id);
    // The Warden is a mountain: he only ever moves one tile per shove,
    // even when a dominoed ally or a blast crashes into him.
    if (unit.cls === 'warden') steps = Math.min(steps, 1);
    let { x, y } = posOf(unit);
    let slid = false;
    let fell = false;
    // Terrace drop: falling to lower ground hurts, per level fallen.
    const noteDrop = (fromX, fromY, toX, toY) => {
      if (terrainAt(state, toX, toY) === 'O') return;
      const fall = tileElevation(state, fromX, fromY) - tileElevation(state, toX, toY);
      if (fall > 0) {
        seg.damage += DROP_PER_LEVEL * fall;
        seg.notes.push(`DROP +${DROP_PER_LEVEL * fall}`);
      }
    };
    const enterTile = (ground) => {
      if (ground === '*' && !seg.firePaid) {
        seg.firePaid = true;
        seg.damage += 6;
        seg.status = 'burning';
        note(seg, 'INTO THE FIRE +6');
      }
      if (ground === 'O') {
        seg.damage += 12;
        note(seg, 'CHASM FALL +12');
        fell = true;
      }
      if (ground === 'I' && steps === 0 && !slid && !fell) {
        slid = true;
        steps = 1;
        note(seg, 'ICE SLIDE');
      }
    };
    while (steps > 0 && !fell) {
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      const ground = terrainAt(state, nx, ny);
      if (ground === '#') {
        seg.damage += 3;
        note(seg, 'CRUSH +3');
        break;
      }
      const keg = kegAtVirtual(nx, ny);
      if (keg) {
        note(seg, 'INTO THE KEG 💥');
        queueExplosion(keg);
        break;
      }
      const occupant = occupantAt(nx, ny);
      if (occupant && occupant.id !== unit.id) {
        if (inTree.has(occupant.id)) {
          // Pile-up: the body ahead already dominoed and stopped short
          // (chasm lip, wall, keg). This body just thuds in behind it.
          break;
        }
        // CHAIN SHOVE: crash damage both ways, momentum transfers.
        seg.damage += CRASH_DAMAGE;
        note(seg, `CRASH +${CRASH_DAMAGE}`);
        const struck = pushBody(occupant, steps, dir, phase, inTree);
        struck.damage += CRASH_DAMAGE;
        if (!struck.notes.includes(`CRASH +${CRASH_DAMAGE}`)) {
          struck.notes.unshift(`CRASH +${CRASH_DAMAGE}`);
        }
        const struckPos = posOf(occupant);
        if (struckPos.x === nx && struckPos.y === ny) {
          break; // Nowhere for either body to go: a two-body pile-up.
        }
        // Follow through into the vacated tile, then keep any momentum
        // the crash did not spend.
        noteDrop(x, y, nx, ny);
        x = nx;
        y = ny;
        steps--;
        enterTile(terrainAt(state, x, y));
        continue;
      }
      noteDrop(x, y, nx, ny);
      x = nx;
      y = ny;
      steps--;
      enterTile(ground);
    }
    seg.endX = x;
    seg.endY = y;
    virtual.set(unit.id, { x, y });
    const landing = terrainAt(state, x, y);
    if (landing === '~') {
      // The ford douses even a blast-lit burn.
      seg.status = 'soaked';
      note(seg, 'SOAKED: next hit +4');
    }
    return seg;
  }

  // Detonate every queued keg in order. A blast hurts and shoves every
  // living unit within one tile (Chebyshev radius 1, diagonals included),
  // friend or foe, and chain-detonates any keg in that radius. Victims
  // are snapshotted where they stand when the barrel goes off; each is
  // then pushed directly away from the centre, which can crash them into
  // bodies, hazards or the next keg. New detonations join the queue.
  function processExplosions() {
    while (explosionQueue.length) {
      const centre = explosionQueue.shift();
      for (const keg of [...kegsAlive.values()]) {
        if (Math.max(Math.abs(keg.x - centre.x), Math.abs(keg.y - centre.y)) <= 1) {
          queueExplosion(keg);
        }
      }
      const victims = state.units
        .filter((u) => u.hp > 0)
        .map((u) => ({ unit: u, at: posOf(u) }))
        .filter(({ at }) => Math.max(
          Math.abs(at.x - centre.x), Math.abs(at.y - centre.y),
        ) <= 1)
        .sort((a, b) => {
          const da = Math.abs(a.at.x - centre.x) + Math.abs(a.at.y - centre.y);
          const db = Math.abs(b.at.x - centre.x) + Math.abs(b.at.y - centre.y);
          return da - db || a.unit.id - b.unit.id;
        });
      for (const { unit, at } of victims) {
        const seg = segmentFor(unit, 'blast');
        seg.damage += KEG_BLAST_DAMAGE;
        kegDamage += KEG_BLAST_DAMAGE;
        if (seg.status !== 'soaked') seg.status = 'burning';
        note(seg, `KEG BLAST +${KEG_BLAST_DAMAGE}`);
        const dir = {
          dx: Math.sign(at.x - centre.x),
          dy: Math.sign(at.y - centre.y),
        };
        if (dir.dx !== 0 || dir.dy !== 0) {
          pushBody(unit, 1, dir, 'blast');
        }
      }
    }
  }

  function finish(primarySeg, dir) {
    processExplosions();
    const hazardDamage = segments.reduce((sum, s) => sum + s.damage, 0);
    const chainUnits = segments.filter(
      (s) => !attacker || s.unitId !== attacker.id,
    );
    const notes = [];
    if (kegEvents.length) notes.push(`KEG ×${kegEvents.length}`);
    if (chainUnits.length >= 2) notes.push(`CHAIN ×${chainUnits.length}`);
    for (const seg of segments) {
      for (const n of seg.notes) {
        if (!notes.includes(n)) notes.push(n);
      }
    }
    return {
      endX: primarySeg ? primarySeg.endX : 0,
      endY: primarySeg ? primarySeg.endY : 0,
      hazardDamage,
      kegDamage,
      kegCount: kegEvents.length,
      kegEvents,
      notes,
      status: primarySeg ? primarySeg.status : null,
      dir: dir || { dx: 1, dy: 0 },
      chain: chainUnits.length,
      segments,
    };
  }

  return { pushBody, queueExplosion, finish, kegAtVirtual };
}

// Walk the shove without applying it: every body it moves, every keg it
// lights, where each one ends up, and what the ground, the collisions
// and the blasts do to each of them. Pure, so preview and resolution
// always agree.
export function simulateShove(state, attacker, target, distance) {
  const dir = shoveDirection(attacker, target);
  const sim = createSimulation(state, attacker);
  const primary = sim.pushBody(target, distance, dir, 'shove');
  return sim.finish(primary, dir);
}

// Detonate kegs directly (shot, ignited, rained on, pierced): the blast
// and everything it chain-detonates and shoves, simulated exactly.
export function simulateExplosion(state, kegs, attacker = null) {
  const sim = createSimulation(state, attacker);
  for (const keg of kegs) sim.queueExplosion(keg);
  return sim.finish(null, null);
}

function countKills(state, attacker, shove, primaryTarget, primaryDamage) {
  let kills = 0;
  for (const seg of shove.segments) {
    const unit = state.units.find((u) => u.id === seg.unitId);
    if (!unit || unit.side === attacker.side) continue;
    const dealt = seg.damage
      + (primaryTarget && unit.id === primaryTarget.id ? primaryDamage : 0);
    if (dealt >= unit.hp + (unit.shield || 0)) kills++;
  }
  return kills;
}

function friendlyDamage(state, attacker, shove) {
  return shove.segments
    .filter((s) => s.side === attacker.side)
    .reduce((sum, s) => sum + s.damage, 0);
}

// The full preview shown in the side panel: damage, hit chance with its
// reason, the whole shove chain with per-body damage, the keg blast
// contribution inside the total, and whether anyone in it dies.
export function previewStrike(state, attacker, target) {
  const cls = CLASSES[attacker.cls];
  const targetGround = TERRAIN[terrainAt(state, target.x, target.y)];
  let damage = cls.damage;
  const reasons = [];
  const heightDiff = tileElevation(state, attacker.x, attacker.y)
    - tileElevation(state, target.x, target.y);
  const heightBonus = heightDiff > 0
    ? heightDiff * HIGH_GROUND_PER_LEVEL
    : heightDiff * UPHILL_PER_LEVEL;
  if (heightDiff > 0) {
    damage += heightBonus;
    reasons.push(`HIGH GROUND +${heightBonus}`);
  } else if (heightDiff < 0) {
    damage += heightBonus;
    reasons.push(`uphill ${heightBonus}`);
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
  const dropDamage = shove.segments.reduce(
    (sum, seg) => sum + seg.notes
      .filter((n) => n.startsWith('DROP'))
      .reduce((a, n) => a + Number(n.split('+')[1]), 0),
    0,
  );
  return {
    damage, hitChance, shove, total, reasons,
    heightDiff, heightBonus, dropDamage,
    kegDamage: shove.kegDamage,
    kegCount: shove.kegCount,
    friendlyDamage: friendlyDamage(state, attacker, shove),
    chainKills: countKills(state, attacker, shove, target, damage),
    kills: damage + primarySeg.damage >= target.hp + (target.shield || 0),
    coverNote: targetGround.cover ? 'Pinewood: -25% to hit' : '',
  };
}

// Preview for shooting the barrel itself: the total is the damage the
// blast chain deals to the other side; friendly blast damage is called
// out separately so nobody lights a keg under their own knight by
// accident.
export function previewKegStrike(state, attacker, keg) {
  const cls = CLASSES[attacker.cls];
  const shove = simulateExplosion(state, [keg], attacker);
  const enemyDamage = shove.segments
    .filter((s) => s.side !== attacker.side)
    .reduce((sum, s) => sum + s.damage, 0);
  return {
    isKeg: true,
    damage: 0,
    heightDiff: 0, heightBonus: 0,
    dropDamage: shove.segments.reduce(
      (sum, seg) => sum + seg.notes
        .filter((n) => n.startsWith('DROP'))
        .reduce((a, n) => a + Number(n.split('+')[1]), 0),
      0,
    ),
    hitChance: Math.max(35, Math.min(100, cls.hit)),
    shove,
    total: enemyDamage,
    reasons: [],
    kegDamage: shove.kegDamage,
    kegCount: shove.kegCount,
    friendlyDamage: friendlyDamage(state, attacker, shove),
    chainKills: countKills(state, attacker, shove, null, 0),
    kills: false,
    coverNote: '',
  };
}

export function applyDamage(state, unit, amount, label, color, size, quiet = false) {
  let left = amount;
  if (unit.shield > 0) {
    const absorbed = Math.min(unit.shield, left);
    unit.shield -= absorbed;
    left -= absorbed;
    if (absorbed > 0) pushFloat(state, unit, `SHIELD -${absorbed}`, '#9fd8ff');
  }
  unit.hp -= left;
  unit.hurtAt = state.time;
  if (!quiet) pushFloat(state, unit, label || `-${amount}`, color || '#ffd166', size);
  spawnBurst(state, unit, color || '#ffd166', 10);
  if (unit.hp <= 0) {
    unit.hp = 0;
    state.kills += unit.side === 'enemy' ? 1 : 0;
    pushFloat(state, unit, 'DOWN!', '#ffffff', 42);
    spawnBurst(state, unit, '#ffffff', 22);
  }
  return left;
}

// Move every body in a simulated shove to its landing tile, detonate the
// kegs it lit (fireball, scorch mark, the barrel is gone), then settle
// each segment's crash/hazard/blast damage and status. Shared by strikes,
// Arrow Rain and direct keg shots, so the chain works everywhere.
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
  if (shove.kegEvents && shove.kegEvents.length) {
    const gone = new Set(shove.kegEvents.map((k) => k.id));
    state.kegs = (state.kegs || []).filter((k) => !gone.has(k.id));
    state.explosions = state.explosions || [];
    state.scorches = state.scorches || [];
    shove.kegEvents.forEach((event, i) => {
      state.explosions.push({ x: event.x, y: event.y, born: state.time, life: 1.15 });
      state.scorches.push({ x: event.x, y: event.y });
      // Adjacent barrels fan their labels apart instead of colliding.
      const fan = (i - (shove.kegEvents.length - 1) / 2) * 0.55;
      pushFloat(state, { x: event.x + fan, y: event.y }, '💥 KEG!', '#ffb703', 44);
      spawnBurst(state, event, '#ff8c1a', 26);
      spawnBurst(state, event, '#ffd23f', 16);
    });
  }
  for (const seg of shove.segments) {
    const unit = state.units.find((u) => u.id === seg.unitId);
    if (!unit) continue;
    if (seg.damage > 0 && unit.hp > 0) {
      // One big number per body: the segment total. Terrain payoffs get
      // a second label; crash/keg notes would just shout over each other.
      const big = seg.damage >= 7;
      applyDamage(state, unit, seg.damage, `-${seg.damage}`, '#ffb703', big ? 44 : 34);
      const extra = seg.notes
        .filter((n) => /CHASM|FIRE/.test(n))
        .sort((a, b) => notePriority(b) - notePriority(a));
      if (extra.length && unit.hp > 0) pushFloat(state, unit, extra[0], '#ffd166', 30);
    }
    if (seg.status === 'burning') unit.burning = 2;
    if (seg.status === 'soaked') {
      unit.soaked = true;
      unit.burning = 0;
    }
  }
}

function strikeBanner(state, preview) {
  const { shove } = preview;
  if (shove.kegCount > 0) {
    state.banner = {
      text: shove.chain >= 2
        ? `💥 KEG ×${shove.kegCount} · CHAIN ×${shove.chain}!`
        : `💥 POWDER KEG ×${shove.kegCount}!`,
      sub: preview.chainKills > 0
        ? `The barrel did the work — ${preview.total} damage, ${preview.chainKills} down!`
        : `Blast shoves everyone — ${preview.total} damage from one hit.`,
      until: state.time + 1.6,
    };
  } else if (shove.chain >= 2) {
    state.banner = {
      text: `CHAIN SHOVE ×${shove.chain}!`,
      sub: preview.chainKills > 0
        ? `Dominoed into the terrain — ${preview.total} damage, ${preview.chainKills} down!`
        : `Bodies domino into the terrain — ${preview.total} damage from one hit.`,
      until: state.time + 1.5,
    };
  } else {
    return false;
  }
  return true;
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
  // In a chain/keg strike the segment totals carry the numbers; the
  // strike's own float would only collide with them.
  const quietStrike = preview.shove.chain >= 2 || preview.kegCount > 0;
  applyDamage(state, target, preview.damage, `-${preview.damage}`, undefined, 38, quietStrike);
  applyShoveSegments(state, preview.shove);
  const bannered = strikeBanner(state, preview);
  if (!bannered) {
    if (preview.kills && target.hp <= 0) {
      state.banner = {
        text: preview.shove.notes.length ? 'HAZARD KILL!' : 'KILL!',
        sub: preview.shove.notes.length
          ? preview.shove.notes.join(' · ')
          : `${CLASSES[target.cls].name} is down.`,
        until: state.time + 1.4,
      };
    }
  }
  return { hit: true, preview };
}

// Shoot the barrel: roll to hit, then the blast chain resolves exactly
// as previewed.
export function resolveKegStrike(state, attacker, keg, opts = {}) {
  const preview = previewKegStrike(state, attacker, keg);
  const roll = state.random() * 100;
  if (!opts.guaranteed && roll >= preview.hitChance) {
    pushFloat(state, keg, 'MISS!', '#cbd5e1', 34);
    state.banner = { text: 'MISS!', sub: 'The shot whistled past the keg.', until: state.time + 1.1 };
    return { hit: false, preview };
  }
  applyShoveSegments(state, preview.shove);
  strikeBanner(state, preview);
  return { hit: true, preview };
}

// Pyra / hexer ignite: blast damage plus grass catching fire in a plus.
// A keg caught in the plus detonates — fire is fire.
export function igniteTile(state, cx, cy, damage, side) {
  let lit = 0;
  const kegsLit = [];
  for (const [x, y] of [[cx, cy], [cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
    const ground = terrainAt(state, x, y);
    if (ground === '.' || ground === 'F') {
      setTerrain(state, x, y, '*');
      lit++;
    }
    if (ground === 'I') setTerrain(state, x, y, '~');
    const keg = kegAt(state, x, y);
    if (keg) kegsLit.push(keg);
    const victim = unitAt(state, x, y);
    if (victim && victim.side !== side) {
      applyDamage(state, victim, damage, `IGNITE -${damage}`, '#ff7a45');
      victim.burning = 2;
    }
    spawnBurst(state, { x, y }, '#ff7a45', 8);
  }
  if (kegsLit.length) {
    applyShoveSegments(state, simulateExplosion(state, kegsLit, null));
  }
  return lit;
}

// Fire spreads to one neighbouring grass tile at each round's end, and
// burning units take their tick at the start of their activation. Fire
// that spreads onto a keg tile lights the fuse.
export function spreadFire(state) {
  const fires = [];
  state.tiles.forEach((row, y) => row.forEach((code, x) => {
    if (code === '*') fires.push({ x, y });
  }));
  const kegsLit = [];
  for (const fire of fires) {
    if (state.random() < 0.35) continue;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const [dx, dy] = dirs[Math.floor(state.random() * 4)];
    const nx = fire.x + dx;
    const ny = fire.y + dy;
    if (terrainAt(state, nx, ny) === '.') {
      setTerrain(state, nx, ny, '*');
      const keg = kegAt(state, nx, ny);
      if (keg) kegsLit.push(keg);
    }
  }
  if (kegsLit.length) {
    applyShoveSegments(state, simulateExplosion(state, kegsLit, null));
  }
}

function notePriority(note) {
  if (note.includes('KEG')) return 6;
  if (note.includes('CHASM')) return 5;
  if (note.includes('DROP')) return 4;
  if (note.includes('FIRE')) return 3;
  if (note.includes('CRUSH')) return 2;
  if (note.includes('ICE')) return 1;
  return 0;
}

export function pushFloat(state, at, text, color, size) {
  // Rise stacks per tile, so labels over one body fan out vertically
  // without launching floats from the far side of the board into the
  // title bar.
  const stacked = state.floats.filter((f) => f.x === at.x && f.y === at.y).length;
  state.floats.push({
    x: at.x, y: at.y, text, color, size: size || 30,
    born: state.time, life: 1.7, rise: Math.min(3, stacked),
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
