// Height + intent functional tests (v3): terraced elevation as a rule —
// HIGH GROUND strike bonus, DROP fall damage in the shove simulator,
// climbing move costs, terrace-top range — and enemy INTENT telegraphs
// that match the plan the AI executes, exact damage included.
// Run: node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { previewStrike, resolveStrike } from '../game/src/combat.js';
import { attackRangeFrom, moveRange } from '../game/src/board.js';
import { computeIntents, intentFor, planEnemyActivation } from '../game/src/enemy-ai.js';

let nextId = 1;
function unit(side, cls, x, y, hp = 30) {
  return {
    id: nextId++, side, cls, x, y, hp, maxHp: hp, shield: 0,
    burning: 0, soaked: false, frozen: false, movedTiles: 0,
    abilityReadyRound: 1, slideFrom: null,
  };
}

function state(rows, elevRows, units) {
  nextId = 1;
  units.forEach((u, i) => { u.id = i + 1; });
  return {
    tiles: rows.map((r) => r.split('')),
    elevations: elevRows.map((r) => r.split('').map(Number)),
    units, round: 1, time: 0, kills: 0, banner: null,
    floats: [], particles: [], random: () => 0.01, queue: [], queueIndex: 0,
  };
}

const FLAT = Array(7).fill('...........');
const LEVEL0 = Array(7).fill('00000000000');

test('cover scenario: terrace CHAIN x3 = 43, HIGH GROUND +3, DROP +8, 3 down', () => {
  const rows = [...FLAT];
  rows[3] = '...H...*...'; // knight terrace top 3,3; fire 7,3
  const elev = [...LEVEL0];
  elev[3] = '11221110000';
  const knight = unit('hero', 'knight', 3, 3, 24);
  const brute = unit('enemy', 'brute', 4, 3, 14);
  const skitter = unit('enemy', 'skitter', 5, 3, 14);
  const stinger = unit('enemy', 'stinger', 6, 3, 13);
  const s = state(rows, elev, [knight, brute, skitter, stinger]);
  const p = previewStrike(s, knight, brute);
  assert.equal(p.heightDiff, 1);
  assert.equal(p.heightBonus, 3);
  assert.equal(p.damage, 11); // 8 + HIGH GROUND 3
  assert.ok(p.reasons.includes('HIGH GROUND +3'));
  assert.equal(p.shove.chain, 3);
  assert.equal(p.dropDamage, 8); // skitter +4, stinger +4 off the shelf
  assert.equal(p.total, 43);
  assert.equal(p.chainKills, 3);
  const dmg = Object.fromEntries(p.shove.segments.map((seg) => [seg.cls, seg.damage]));
  assert.deepEqual(dmg, { brute: 3, skitter: 16, stinger: 13 });
  // Preview is pure; resolution delivers exactly the preview.
  assert.deepEqual([brute.x, skitter.x, stinger.x], [4, 5, 6]);
  resolveStrike(s, knight, brute, { guaranteed: true });
  assert.deepEqual([brute.x, skitter.x, stinger.x], [6, 7, 8]);
  assert.equal(brute.hp, 0);
  assert.equal(skitter.hp, 0);
  assert.equal(stinger.hp, 0);
  assert.match(s.banner.text, /CHAIN SHOVE ×3/);
});

test('uphill strike loses 2 per level; two levels down gains 6', () => {
  const elev = [...LEVEL0];
  elev[3] = '00200000000'; // terrace top at 2,3
  const low = unit('hero', 'knight', 3, 3);
  const high = unit('enemy', 'brute', 2, 3, 26);
  const s = state(FLAT, elev, [low, high]);
  const up = previewStrike(s, low, high);
  assert.equal(up.heightDiff, -2);
  assert.equal(up.heightBonus, -4);
  assert.equal(up.damage, 4); // 8 - 4 uphill
  const down = previewStrike(s, high, low);
  assert.equal(down.heightBonus, 6);
  assert.equal(down.damage, 14); // brute 8 + 6
});

test('drop into the chasm does not stack with the chasm fall', () => {
  const rows = [...FLAT];
  rows[3] = '......O....'; // chasm 6,3
  const elev = [...LEVEL0];
  elev[3] = '00002100000'; // knight 4,3 elev2, brute 5,3 elev1
  const knight = unit('hero', 'knight', 4, 3);
  const brute = unit('enemy', 'brute', 5, 3, 26);
  const s = state(rows, elev, [knight, brute]);
  const p = previewStrike(s, knight, brute);
  assert.equal(p.damage, 11);
  assert.equal(p.dropDamage, 0);
  assert.equal(p.total, 23); // 11 + chasm 12, no DROP on top
  assert.ok(p.shove.segments[0].notes.some((n) => n.includes('CHASM')));
  assert.ok(!p.shove.segments[0].notes.some((n) => n.startsWith('DROP')));
});

test('climbing a terrace costs +1 move per level; descending is free', () => {
  const elev = [...LEVEL0];
  elev[3] = '00001210000'; // steps up at 4,3 (1) and 5,3 (2)
  const knight = unit('hero', 'knight', 3, 3); // move 4, elev 0
  const s = state(FLAT, elev, [knight]);
  const range = moveRange(s, knight);
  const costAt = (x, y) => range.tiles.find((t) => t.x === x && t.y === y)?.cost;
  assert.equal(costAt(4, 3), 2); // 1 ground + 1 climb
  assert.equal(costAt(5, 3), 4); // + 1 ground + 1 climb
  assert.equal(costAt(6, 3), undefined); // beyond budget after the climb
  // From the top, the same steps down cost plain ground.
  const top = unit('hero', 'knight', 5, 3);
  const s2 = state(FLAT, elev, [top]);
  const range2 = moveRange(s2, top);
  assert.equal(range2.tiles.find((t) => t.x === 3 && t.y === 3)?.cost, 2);
});

test('terrace top (elevation 2) extends ranged attack range by one', () => {
  const elev = [...LEVEL0];
  elev[3] = '00002000000'; // archer perch at 4,3
  const archer = unit('hero', 'archer', 4, 3);
  const s = state(FLAT, elev, [archer]);
  const tiles = attackRangeFrom(s, archer, 4, 3);
  assert.ok(tiles.some((t) => t.x === 8 && t.y === 3)); // range 4 downhill
  const sFlat = state(FLAT, LEVEL0, [archer]);
  const flatTiles = attackRangeFrom(sFlat, archer, 4, 3);
  assert.ok(!flatTiles.some((t) => t.x === 8 && t.y === 3));
});

test('intent telegraphs the exact plan and damage the AI will execute', () => {
  // Brute beside the knight with the archer behind him: a chain strike.
  const brute = unit('enemy', 'brute', 6, 3, 26);
  const knight = unit('hero', 'knight', 5, 3, 30);
  const archer = unit('hero', 'archer', 4, 3, 20);
  const s = state(FLAT, LEVEL0, [brute, knight, archer]);
  const intent = intentFor(s, brute);
  assert.equal(intent.type, 'strike');
  assert.equal(intent.targetId, knight.id);
  assert.equal(intent.chain, 2);
  // Damage on the pill is the exact preview from the planned tile.
  const ghost = {
    ...brute, x: intent.moveTo.x, y: intent.moveTo.y,
    movedTiles: intent.plan.moveTo.cost || 0,
  };
  assert.equal(intent.damage, previewStrike(s, ghost, knight).total);
  // The stored plan is the planner's own output — execution uses it as-is.
  assert.deepEqual(
    { type: intent.plan.type, targetId: intent.plan.targetId },
    (() => {
      const plan = planEnemyActivation(s, brute);
      return { type: plan.type, targetId: plan.targetId };
    })(),
  );
});

test('computeIntents covers every living foe; advance intent names a tile', () => {
  const skitter = unit('enemy', 'skitter', 10, 3, 14);
  const hexer = unit('enemy', 'hexer', 10, 5, 17);
  const knight = unit('hero', 'knight', 1, 3, 30);
  const s = state(FLAT, LEVEL0, [skitter, hexer, knight]);
  const intents = computeIntents(s);
  assert.equal(intents.length, 2);
  for (const intent of intents) {
    assert.ok(['strike', 'advance', 'hexfire', 'slam'].includes(intent.type));
    if (intent.type === 'advance') {
      assert.ok(intent.moveTo.x < 10, 'advance intent moves toward the heroes');
    }
  }
});

test('intent damage prices HIGH GROUND and DROP from the planned tile', () => {
  // Brute on a terrace shelf above the knight, fire in the basin behind:
  // the telegraph must include the height bonus and the drop.
  const rows = [...FLAT];
  rows[3] = '...*.......'; // fire 3,3
  const elev = [...LEVEL0];
  elev[3] = '00000120000'; // knight 5,3 elev1, brute 6,3 elev2
  const brute = unit('enemy', 'brute', 6, 3, 26);
  const knight = unit('hero', 'knight', 5, 3, 30);
  const s = state(rows, elev, [brute, knight]);
  const intent = intentFor(s, brute);
  assert.equal(intent.type, 'strike');
  assert.equal(intent.targetId, knight.id);
  // From wherever it plans to stand, damage equals the exact preview.
  const ghost = {
    ...brute, x: intent.moveTo.x, y: intent.moveTo.y,
    movedTiles: intent.plan.moveTo.cost || 0,
  };
  const preview = previewStrike(s, ghost, knight);
  assert.equal(intent.damage, preview.total);
  assert.ok(preview.heightBonus > 0 || preview.dropDamage > 0,
    'height is part of the telegraphed damage');
});
