// Powder keg functional tests: blast damage, chain detonation, blast
// shoves into hazards, friendly fire, preview/resolution agreement to
// the point, and the enemy AI both avoiding and exploiting barrels.
// Run: node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  igniteTile, previewKegStrike, previewStrike, resolveKegStrike,
  resolveStrike,
} from '../game/src/combat.js';
import { moveRange } from '../game/src/board.js';
import { kegDanger, planEnemyActivation } from '../game/src/enemy-ai.js';

function unit(side, cls, x, y, hp = 30) {
  return {
    id: 0, side, cls, x, y, hp, maxHp: hp, shield: 0,
    burning: 0, soaked: false, frozen: false, movedTiles: 0,
    abilityReadyRound: 1, slideFrom: null,
  };
}

function state(rows, units, kegs = []) {
  units.forEach((u, i) => { u.id = i + 1; });
  return {
    tiles: rows.map((r) => r.split('')),
    units,
    kegs: kegs.map(([x, y], i) => ({ id: 100 + i, x, y })),
    explosions: [], scorches: [],
    round: 1, time: 0, kills: 0, banner: null,
    floats: [], particles: [], random: () => 0.01, queue: [], queueIndex: 0,
  };
}

const FLAT = Array(7).fill('...........');

test('cover scenario: arrow dominoes brute+skitter into keg, chain-detonates second keg, 40 total', () => {
  const archer = unit('hero', 'archer', 2, 3, 20);
  const brute = unit('enemy', 'brute', 4, 3, 19);
  const skitter = unit('enemy', 'skitter', 5, 3, 14);
  const hexer = unit('enemy', 'hexer', 8, 3, 17);
  const stinger = unit('enemy', 'stinger', 7, 2, 11);
  const s = state(FLAT, [archer, brute, skitter, hexer, stinger], [[6, 3], [7, 3]]);
  const p = previewStrike(s, archer, brute);
  assert.equal(p.damage, 7);
  assert.equal(p.kegCount, 2);
  assert.equal(p.kegDamage, 21); // skitter 7 + hexer 7 + stinger 7
  assert.equal(p.shove.chain, 4); // brute, skitter, hexer, stinger
  assert.equal(p.total, 40); // 7 hit + 12 crash + 21 blast
  assert.equal(p.friendlyDamage, 0);
  const seg = Object.fromEntries(p.shove.segments.map((x) => [x.unitId, x]));
  assert.equal(seg[brute.id].damage, 6); // crash into skitter + blast crash back
  assert.deepEqual([seg[brute.id].endX, seg[brute.id].endY], [3, 3]); // blown west
  assert.equal(seg[skitter.id].damage, 13); // crash 3 + blast 7 + crash 3
  assert.deepEqual([seg[skitter.id].endX, seg[skitter.id].endY], [4, 3]);
  assert.deepEqual([seg[hexer.id].endX, seg[hexer.id].endY], [9, 3]);
  assert.deepEqual([seg[stinger.id].endX, seg[stinger.id].endY], [8, 1]); // diagonal blast shove
  // Preview is pure: nobody moved, both kegs still stand.
  assert.deepEqual([brute.x, skitter.x, hexer.x, stinger.y], [4, 5, 8, 2]);
  assert.equal(s.kegs.length, 2);
  // Resolution delivers exactly the preview.
  const r = resolveStrike(s, archer, brute, { guaranteed: true });
  assert.equal(r.hit, true);
  assert.equal(brute.hp, 19 - 7 - 6);
  assert.equal(skitter.hp, 14 - 13);
  assert.equal(hexer.hp, 17 - 7);
  assert.equal(stinger.hp, 11 - 7);
  assert.deepEqual([brute.x, brute.y], [3, 3]);
  assert.deepEqual([skitter.x, skitter.y], [4, 3]);
  assert.deepEqual([hexer.x, hexer.y], [9, 3]);
  assert.deepEqual([stinger.x, stinger.y], [8, 1]);
  assert.equal(s.kegs.length, 0);
  assert.equal(s.explosions.length, 2);
  assert.equal(s.scorches.length, 2);
  assert.match(s.banner.text, /KEG ×2 · CHAIN ×4/);
});

test('shooting the keg: blast hits both sides, preview splits enemy and friendly damage', () => {
  const archer = unit('hero', 'archer', 2, 3, 20);
  const knight = unit('hero', 'knight', 4, 3, 30);
  const brute = unit('enemy', 'brute', 6, 3, 26);
  const hexer = unit('enemy', 'hexer', 5, 2, 17);
  const s = state(FLAT, [archer, knight, brute, hexer], [[5, 3]]);
  const p = previewKegStrike(s, archer, s.kegs[0]);
  assert.equal(p.kegCount, 1);
  assert.equal(p.total, 14); // brute 7 + hexer 7, enemy side only
  assert.equal(p.friendlyDamage, 7); // the knight was standing too close
  const r = resolveKegStrike(s, archer, s.kegs[0], { guaranteed: true });
  assert.equal(r.hit, true);
  assert.equal(knight.hp, 30 - 7);
  assert.equal(brute.hp, 26 - 7);
  assert.equal(hexer.hp, 17 - 7);
  assert.deepEqual([knight.x, knight.y], [3, 3]); // blown west, away from barrel
  assert.deepEqual([brute.x, brute.y], [7, 3]);
  assert.deepEqual([hexer.x, hexer.y], [5, 1]); // blown north, away from barrel
  assert.equal(s.kegs.length, 0);
  assert.equal(knight.burning, 2);
});

test('blast shove into hazards: fire and chasm stack on the blast', () => {
  const rowsFire = [...FLAT];
  rowsFire[3] = '.......*...'; // fire at 7,3
  const archer = unit('hero', 'archer', 2, 3, 20);
  const brute = unit('enemy', 'brute', 6, 3, 26);
  const s = state(rowsFire, [archer, brute], [[5, 3]]);
  const p = previewKegStrike(s, archer, s.kegs[0]);
  assert.equal(p.total, 13); // blast 7 + fire 6
  resolveKegStrike(s, archer, s.kegs[0], { guaranteed: true });
  assert.equal(brute.hp, 26 - 13);
  assert.deepEqual([brute.x, brute.y], [7, 3]);
  assert.equal(brute.burning, 2);

  const rowsChasm = [...FLAT];
  rowsChasm[3] = '.......O...'; // chasm at 7,3
  const archer2 = unit('hero', 'archer', 2, 3, 20);
  const brute2 = unit('enemy', 'brute', 6, 3, 26);
  const s2 = state(rowsChasm, [archer2, brute2], [[5, 3]]);
  assert.equal(previewKegStrike(s2, archer2, s2.kegs[0]).total, 19); // 7 + 12
  resolveKegStrike(s2, archer2, s2.kegs[0], { guaranteed: true });
  assert.equal(brute2.hp, 26 - 19);
  assert.deepEqual([brute2.x, brute2.y], [7, 3]);
});

test('chain detonation reaches victims the first keg cannot', () => {
  const archer = unit('hero', 'archer', 2, 3, 20);
  const brute = unit('enemy', 'brute', 7, 3, 26);
  const s = state(FLAT, [archer, brute], [[5, 3], [6, 3]]);
  const p = previewKegStrike(s, archer, s.kegs[0]);
  assert.equal(p.kegCount, 2);
  assert.equal(p.total, 7); // only the second barrel reaches the brute
  resolveKegStrike(s, archer, s.kegs[0], { guaranteed: true });
  assert.equal(brute.hp, 26 - 7);
  assert.deepEqual([brute.x, brute.y], [8, 3]);
  assert.equal(s.kegs.length, 0);
});

test('kegs block movement and ignite detonates them', () => {
  const knight = unit('hero', 'knight', 4, 3, 30);
  const brute = unit('enemy', 'brute', 6, 3, 26);
  const s = state(FLAT, [knight, brute], [[5, 3]]);
  const range = moveRange(s, knight);
  assert.ok(!range.tiles.some((t) => t.x === 5 && t.y === 3),
    'keg tile must not be a move destination');
  igniteTile(s, 5, 3, 5, 'hero');
  assert.equal(s.kegs.length, 0);
  assert.equal(brute.hp, 26 - 5 - 7); // ignite plus blast
  assert.equal(knight.hp, 30 - 7); // friendly blast, no ignite (own side)
});

test('enemy AI refuses to end its move beside a keg', () => {
  const knight = unit('hero', 'knight', 1, 3, 30);
  const skitter = unit('enemy', 'skitter', 10, 3, 14);
  const s = state(FLAT, [knight, skitter], [[7, 3]]);
  assert.ok(kegDanger(s, skitter, { x: 6, y: 3 }) >= 10);
  assert.equal(kegDanger(s, skitter, { x: 6, y: 1 }), 0);
  const plan = planEnemyActivation(s, skitter);
  const cheb = Math.max(Math.abs(plan.moveTo.x - 7), Math.abs(plan.moveTo.y - 3));
  assert.ok(cheb > 1, `AI ended beside the keg: ${JSON.stringify(plan.moveTo)}`);
});

test('enemy AI shoots the keg beside clustered heroes', () => {
  const knight = unit('hero', 'knight', 5, 3, 30);
  const archer = unit('hero', 'archer', 5, 2, 20);
  const stinger = unit('enemy', 'stinger', 9, 3, 16);
  const s = state(FLAT, [knight, archer, stinger], [[6, 3]]);
  const plan = planEnemyActivation(s, stinger);
  assert.equal(plan.type, 'keg');
  assert.equal(plan.kegId, s.kegs[0].id);
});
