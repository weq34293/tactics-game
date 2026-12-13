// Chain shove functional tests: constructed boards, exact assertions on
// crash damage, momentum transfer, landing tiles and preview totals.
// Run: node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { previewStrike, resolveStrike, simulateShove } from '../game/src/combat.js';
import { dominoDanger, netChainValue, planEnemyActivation } from '../game/src/enemy-ai.js';

let nextId = 1;
function unit(side, cls, x, y, hp = 30) {
  return {
    id: nextId++, side, cls, x, y, hp, maxHp: hp, shield: 0,
    burning: 0, soaked: false, frozen: false, movedTiles: 0,
    abilityReadyRound: 1, slideFrom: null,
  };
}

function state(rows, units) {
  nextId = 1;
  // Re-id in array order for determinism.
  units.forEach((u, i) => { u.id = i + 1; });
  return {
    tiles: rows.map((r) => r.split('')),
    units, round: 1, time: 0, kills: 0, banner: null,
    floats: [], particles: [], random: () => 0.01, queue: [], queueIndex: 0,
  };
}

const FLAT = Array(7).fill('...........');

test('cover scenario: knight shoves brute into skitter into fire, CHAIN x2 = 26', () => {
  const rows = [...FLAT];
  rows[3] = '.......*...'; // fire at 7,3
  const knight = unit('hero', 'knight', 4, 3);
  const brute = unit('enemy', 'brute', 5, 3, 19);
  const skitter = unit('enemy', 'skitter', 6, 3, 14);
  const s = state(rows, [knight, brute, skitter]);
  const p = previewStrike(s, knight, brute);
  assert.equal(p.damage, 8);
  assert.equal(p.shove.chain, 2);
  assert.equal(p.total, 26); // 8 hit + brute (crash 3 + fire 6) + skitter (crash 3 + fire 6)
  const [segB, segS] = p.shove.segments;
  assert.deepEqual([segB.endX, segB.endY], [7, 3]); // brute follows through into the fire
  assert.deepEqual([segS.endX, segS.endY], [8, 3]); // skitter dominoed through fire to grass
  assert.equal(segB.damage, 9);
  assert.equal(segS.damage, 9);
  assert.equal(segB.status, 'burning');
  assert.equal(segS.status, 'burning');
  // Preview is pure: nothing moved.
  assert.deepEqual([brute.x, brute.y, skitter.x, skitter.y], [5, 3, 6, 3]);
  // Resolution delivers exactly the preview.
  const r = resolveStrike(s, knight, brute, { guaranteed: true });
  assert.equal(r.hit, true);
  assert.deepEqual([brute.x, brute.y], [7, 3]);
  assert.deepEqual([skitter.x, skitter.y], [8, 3]);
  assert.equal(brute.hp, 19 - 8 - 9);
  assert.equal(skitter.hp, 14 - 9);
  assert.equal(brute.burning, 2);
  assert.match(s.banner.text, /CHAIN SHOVE ×2/);
});

test('ice chain: archer pins skitter into brute, ice slide into chasm = 25', () => {
  const rows = [...FLAT];
  rows[2] = '....IIIIOO.'; // ice 4-7, chasm 8-9 on row 2
  const archer = unit('hero', 'archer', 3, 2);
  const skitter = unit('enemy', 'skitter', 5, 2, 14);
  const brute = unit('enemy', 'brute', 6, 2, 26);
  const s = state(rows, [archer, skitter, brute]);
  const p = previewStrike(s, archer, skitter);
  assert.equal(p.damage, 7);
  assert.equal(p.shove.chain, 2);
  assert.equal(p.total, 25); // 7 + skitter crash 3 + brute (crash 3 + chasm 12)
  const [segS, segB] = p.shove.segments;
  assert.deepEqual([segS.endX, segS.endY], [7, 2]); // follows through, slides on ice
  assert.deepEqual([segB.endX, segB.endY], [8, 2]); // slid off the ice into the chasm
  assert.equal(segB.damage, 15);
  assert.ok(segB.notes.some((n) => n.includes('ICE SLIDE')));
  assert.ok(segB.notes.some((n) => n.includes('CHASM')));
  resolveStrike(s, archer, skitter, { guaranteed: true });
  assert.equal(skitter.hp, 14 - 7 - 3);
  assert.equal(brute.hp, 26 - 15);
  assert.deepEqual([brute.x, brute.y], [8, 2]);
});

test('three-body domino into a wall: pile-up crush, nobody passes through', () => {
  const rows = [...FLAT];
  rows[3] = '........#..'; // wall at 8,3
  const knight = unit('hero', 'knight', 4, 3);
  const a = unit('enemy', 'skitter', 5, 3, 20);
  const b = unit('enemy', 'skitter', 6, 3, 20);
  const c = unit('enemy', 'brute', 7, 3, 26);
  const s = state(rows, [knight, a, b, c]);
  const p = previewStrike(s, knight, a);
  assert.equal(p.shove.chain, 3);
  // c is crushed against the wall and cannot move, so b and a pile up
  // behind it: crash damage all round, positions unchanged.
  const ends = p.shove.segments.map((seg) => [seg.endX, seg.endY]);
  assert.deepEqual(ends, [[5, 3], [6, 3], [7, 3]]);
  const dmg = Object.fromEntries(p.shove.segments.map((seg) => [seg.unitId, seg.damage]));
  assert.equal(dmg[a.id], 3); // crash into b
  assert.equal(dmg[b.id], 6); // crashed into, then crash into c
  assert.equal(dmg[c.id], 6); // crashed into + wall crush
  assert.equal(p.total, 8 + 3 + 6 + 6);
});

test('warden caps chain momentum at one tile even as the struck body', () => {
  const rows = [...FLAT];
  rows[3] = '........O..'; // chasm at 8,3
  const knight = unit('hero', 'knight', 4, 3);
  const skitter = unit('enemy', 'skitter', 5, 3, 20);
  const warden = unit('enemy', 'warden', 6, 3, 58);
  const s = state(rows, [knight, skitter, warden]);
  const p = previewStrike(s, knight, skitter);
  const segW = p.shove.segments[1];
  assert.deepEqual([segW.endX, segW.endY], [7, 3]); // moved 1, not 2 into the chasm
  assert.equal(segW.damage, 3); // crash only, no fall
});

test('no chain when the lane is clear: classic shove unchanged', () => {
  const rows = [...FLAT];
  rows[3] = '.......*...';
  const knight = unit('hero', 'knight', 5, 3);
  const brute = unit('enemy', 'brute', 6, 3, 19);
  const s = state(rows, [knight, brute]);
  const p = previewStrike(s, knight, brute);
  assert.equal(p.shove.chain, 1);
  assert.equal(p.total, 14); // 8 + fire 6, the v1 cover number
  assert.deepEqual([p.shove.endX, p.shove.endY], [8, 3]);
});

test('enemy AI values chaining heroes and prices friendly-fire chains', () => {
  // Brute can shove knight west into archer (chain, both heroes hurt)
  // or east... only west lane exists; net value must exceed plain hit.
  const rows = [...FLAT];
  const brute = unit('enemy', 'brute', 6, 3, 26);
  const knight = unit('hero', 'knight', 5, 3, 30);
  const archer = unit('hero', 'archer', 4, 3, 20);
  const s = state(rows, [brute, knight, archer]);
  const p = previewStrike(s, brute, knight);
  assert.equal(p.shove.chain, 2);
  assert.ok(netChainValue(s, p) > p.damage + 5);
  const plan = planEnemyActivation(s, brute);
  assert.equal(plan.type, 'strike');
  assert.equal(plan.targetId, knight.id);
});

test('enemy AI refuses to gift-wrap a domino line when advancing', () => {
  // Skitter far from heroes; ally brute at 6,3 with knight lined up west.
  // Tile 7,3 (directly behind brute) must score as dangerous.
  const rows = [...FLAT];
  const skitter = unit('enemy', 'skitter', 9, 3, 14);
  const brute = unit('enemy', 'brute', 6, 3, 26);
  const knight = unit('hero', 'knight', 4, 3, 30);
  const s = state(rows, [skitter, brute, knight]);
  assert.ok(dominoDanger(s, skitter, { x: 7, y: 3 }) >= 9);
  assert.equal(dominoDanger(s, skitter, { x: 7, y: 1 }), 0);
  const plan = planEnemyActivation(s, skitter);
  assert.ok(!(plan.moveTo.x === 7 && plan.moveTo.y === 3),
    `AI advanced into domino tile: ${JSON.stringify(plan.moveTo)}`);
});

test('simulateShove with explicit distance (Arrow Rain path) chains too', () => {
  const rows = [...FLAT];
  const archer = unit('hero', 'archer', 2, 3);
  const a = unit('enemy', 'skitter', 5, 3, 14);
  const b = unit('enemy', 'skitter', 6, 3, 14);
  const s = state(rows, [archer, a, b]);
  const shove = simulateShove(s, archer, a, 1);
  assert.equal(shove.chain, 2);
  assert.equal(shove.hazardDamage, 6); // crash 3 + crash 3
});
