// Cinderward Tactics — boot, state and the turn engine. Heroes and foes act
// in initiative order; a hero activation is move-then-strike in any order,
// every strike shoves, a shoved body crashes into the next body and
// CHAIN SHOVES it onward, and the ground (fire, ford, ice, chasm, wall)
// does the real damage. v3 adds POWDER KEGS (slam a foe into a barrel or
// shoot it; the blast shoves everyone within a tile, chain-detonating
// neighbouring kegs), TERRACED HEIGHT (strike downhill for HIGH GROUND
// damage, shove foes off edges for DROP damage) and telegraphed enemy
// INTENT the AI executes as shown — all previewed exactly, friendly
// fire included. Clear three maps; the Warden waits on the third.
//
// ?seed=N fixes the dice. ?shot=cover|chain|boss|victory stages a real
// mid-battle frame for screenshots and sets window.__shotReady.

import { CLASSES, COLS, ROWS, VIEW_H, VIEW_W, createRandom, tileAtPixel } from './config.js';
import { LEVELS } from './levels.js';
import {
  attackRangeFrom, buildTurnQueue, canAttackFrom, kegAt, livingUnits,
  moveRange, terrainAt, unitAt,
} from './board.js';
import {
  applyDamage, applyShoveSegments, igniteTile, previewKegStrike,
  previewStrike, pushFloat, resolveKegStrike, resolveStrike,
  simulateExplosion, simulateShove, spawnBurst, spreadFire,
} from './combat.js';
import { computeIntents, planEnemyActivation } from './enemy-ai.js';
import { drawAtmosphere, drawBoard, drawEffects, drawKegs, drawShoveArrow } from './render-board.js';
import { drawUnits } from './render-units.js';
import { BUTTONS, drawBackdrop, drawHud } from './render-hud.js';
import { createInput, fitCanvas } from './input.js';
import { isMuted, setMuted, sfx } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261214;

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
fitCanvas(canvas);
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const state = {
  levelIndex: 0,
  level: LEVELS[0],
  tiles: [],
  elevations: [],
  intents: [],
  units: [],
  kegs: [],
  explosions: [],
  scorches: [],
  stagedPreview: null,
  queue: [],
  queueIndex: 0,
  round: 1,
  phase: 'hero',
  time: 0,
  random: createRandom(seed),
  floats: [],
  particles: [],
  banner: null,
  kills: 0,
  hover: null,
  cursor: { x: 3, y: 3 },
  abilityMode: false,
  hasMoved: false,
  hasActed: false,
  timers: [],
  showHelp: false,
  shotMode: Boolean(shotName),
};

let nextId = 1;

function makeUnit(side, spec) {
  const cls = CLASSES[spec.cls];
  return {
    id: nextId++, side, cls: spec.cls, x: spec.x, y: spec.y,
    hp: cls.hp, maxHp: cls.hp, shield: 0,
    burning: 0, soaked: false, frozen: false,
    movedTiles: 0, abilityReadyRound: 1, slideFrom: null,
  };
}

function loadLevel(index) {
  state.levelIndex = index;
  state.level = LEVELS[index];
  state.tiles = state.level.rows.map((row) => row.split(''));
  state.elevations = (state.level.elevations || [])
    .map((row) => row.split('').map(Number));
  nextId = 1;
  state.units = [
    ...state.level.heroes.map((spec) => makeUnit('hero', spec)),
    ...state.level.enemies.map((spec) => makeUnit('enemy', spec)),
  ];
  state.kegs = (state.level.kegs || []).map((spec, i) => ({
    id: 100 + i, x: spec.x, y: spec.y,
  }));
  state.explosions = [];
  state.scorches = [];
  state.stagedPreview = null;
  state.round = 1;
  state.queue = buildTurnQueue(state);
  state.queueIndex = 0;
  state.phase = 'hero';
  state.floats = [];
  state.particles = [];
  state.timers = [];
  state.abilityMode = false;
  state.hasMoved = false;
  state.hasActed = false;
  state.banner = {
    text: state.level.objective,
    sub: state.level.hint,
    until: state.time + 2.2,
  };
  refreshIntents();
  beginActivation(true);
}

// Recompute every foe's telegraphed intent from the live board. Called
// after each hero action and each enemy activation, so the arrows always
// promise what the AI will actually do next.
function refreshIntents() {
  state.intents = computeIntents(state);
}

function activeUnit() {
  const id = state.queue[state.queueIndex];
  return state.units.find((u) => u.id === id && u.hp > 0) || null;
}

function unitByClass(cls) {
  return state.units.find((u) => u.cls === cls) || null;
}

// Screenshot staging: put a chosen unit at the head of the queue.
function setActive(cls) {
  const unit = unitByClass(cls);
  if (!unit) return;
  state.queue = [unit.id, ...state.queue.filter((id) => id !== unit.id)];
  state.queueIndex = 0;
  state.phase = unit.side === 'hero' ? 'hero' : 'enemy';
  state.hasMoved = false;
  state.hasActed = false;
  state.cursor = { x: unit.x, y: unit.y };
}

function checkEnd() {
  if (state.phase === 'won' || state.phase === 'lost' || state.phase === 'campaign') return true;
  if (livingUnits(state, 'enemy').length === 0) {
    state.phase = state.levelIndex >= LEVELS.length - 1 ? 'campaign' : 'won';
    state.banner = null;
    sfx.victory();
    announce(state.phase === 'campaign' ? 'The crown is yours!' : 'Victory!');
    return true;
  }
  if (livingUnits(state, 'hero').length === 0) {
    state.phase = 'lost';
    state.banner = null;
    sfx.defeat();
    announce('The band prevails.');
    return true;
  }
  return false;
}

function beginActivation(first = false) {
  if (checkEnd()) return;
  let guard = 0;
  while (!activeUnit() && guard < 60) {
    guard++;
    advanceQueue();
    if (checkEnd()) return;
  }
  const unit = activeUnit();
  if (!unit) return;
  state.hasMoved = false;
  state.hasActed = false;
  state.abilityMode = false;
  unit.movedTiles = 0;
  state.phase = unit.side === 'hero' ? 'hero' : 'enemy';
  state.cursor = { x: unit.x, y: unit.y };

  // Burning ticks at the start of the victim's own activation.
  if (unit.burning > 0) {
    unit.burning--;
    applyDamage(state, unit, 3, 'BURN -3', '#ff7a45');
    if (unit.hp <= 0) {
      if (!checkEnd()) schedule(0.8, () => endActivation());
      return;
    }
  }
  if (unit.frozen) {
    pushFloat(state, unit, 'FROZEN — cannot move', '#7dd7ff');
    unit.frozen = false;
    unit.frozenThisTurn = true;
  } else {
    unit.frozenThisTurn = false;
  }

  announce(`${CLASSES[unit.cls].hero}'s turn.`);
  if (unit.side === 'enemy' && !state.shotMode) {
    sfx.enemyTurn();
    schedule(first ? 0.9 : 0.75, () => runEnemyActivation(unit));
  } else if (unit.side === 'hero' && !first) {
    sfx.heroTurn();
  }
}

function advanceQueue() {
  state.queueIndex++;
  if (state.queueIndex >= state.queue.length) {
    state.round++;
    spreadFire(state);
    state.queue = buildTurnQueue(state);
    state.queueIndex = 0;
    if (livingUnits(state, 'enemy').length && livingUnits(state, 'hero').length) {
      state.banner = {
        text: `ROUND ${state.round}`,
        sub: 'The fire spreads. The order resets.',
        until: state.time + 1.2,
      };
    }
  }
}

function endActivation() {
  if (checkEnd()) return;
  advanceQueue();
  refreshIntents();
  beginActivation();
}

function schedule(delay, fn) {
  state.timers.push({ at: state.time + delay, fn });
}

function maybeAutoEnd() {
  if (state.hasMoved && state.hasActed && !checkEnd()) {
    schedule(0.85, () => {
      if (state.phase === 'hero') endActivation();
    });
  }
}

// ---- hero actions -------------------------------------------------------

function heroMove(tile) {
  const unit = activeUnit();
  if (!unit || unit.side !== 'hero' || state.hasMoved || state.phase !== 'hero') return false;
  const range = moveRange(state, { ...unit, frozen: unit.frozenThisTurn });
  const dest = range.tiles.find((t) => t.x === tile.x && t.y === tile.y);
  if (!dest || (dest.x === unit.x && dest.y === unit.y)) return false;
  unit.slideFrom = { x: unit.x, y: unit.y, t: 0 };
  unit.x = dest.x;
  unit.y = dest.y;
  unit.movedTiles = dest.cost;
  state.hasMoved = true;
  sfx.move();
  if (terrainAt(state, unit.x, unit.y) === '*') {
    applyDamage(state, unit, 4, 'FIRE -4', '#ff7a45');
    unit.burning = 2;
  }
  if (unit.cls === 'lancer' && unit.movedTiles >= 3) {
    pushFloat(state, unit, 'CHARGE READY +4', '#d8b4fe');
  }
  refreshIntents();
  if (!checkEnd()) maybeAutoEnd();
  return true;
}

function heroStrike(target) {
  const unit = activeUnit();
  if (!unit || unit.side !== 'hero' || state.hasActed || state.phase !== 'hero') return false;
  if (!target || target.side !== 'enemy') return false;
  if (!canAttackFrom(state, unit, unit.x, unit.y, target)) return false;
  const result = resolveStrike(state, unit, target);
  state.hasActed = true;
  if (result.hit) {
    sfx.strike();
    if (result.preview.kegCount > 0) { sfx.explosion(); sfx.hazard(); }
    else if (result.preview.shove.hazardDamage > 0) sfx.hazard();
    else sfx.shove();
  } else {
    sfx.miss();
  }
  refreshIntents();
  if (!checkEnd()) maybeAutoEnd();
  return true;
}

// Shooting the barrel is a strike like any other: click a keg in range
// and the blast chain resolves exactly as the preview promised.
function heroStrikeKeg(keg) {
  const unit = activeUnit();
  if (!unit || unit.side !== 'hero' || state.hasActed || state.phase !== 'hero') return false;
  if (!keg || !canAttackFrom(state, unit, unit.x, unit.y, keg)) return false;
  const result = resolveKegStrike(state, unit, keg);
  state.hasActed = true;
  if (result.hit) { sfx.explosion(); sfx.hazard(); } else sfx.miss();
  refreshIntents();
  if (!checkEnd()) maybeAutoEnd();
  return true;
}

function abilityTiles(unit) {
  if (!unit) return [];
  const tiles = [];
  if (unit.cls === 'pyro') {
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
        if (d >= 1 && d <= 3) tiles.push({ x, y });
      }
    }
  } else if (unit.cls === 'frostmender') {
    for (const ally of livingUnits(state, 'hero')) {
      if (Math.abs(ally.x - unit.x) + Math.abs(ally.y - unit.y) <= 2) {
        tiles.push({ x: ally.x, y: ally.y });
      }
    }
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (terrainAt(state, x, y) === '~'
          && Math.abs(x - unit.x) + Math.abs(y - unit.y) <= 3) tiles.push({ x, y });
      }
    }
  } else if (unit.cls === 'lancer') {
    for (const foe of livingUnits(state, 'enemy')) {
      if (Math.abs(foe.x - unit.x) + Math.abs(foe.y - unit.y) === 1) {
        tiles.push({ x: foe.x, y: foe.y });
      }
    }
  }
  return tiles;
}

function useAbility(tile) {
  const unit = activeUnit();
  if (!unit || unit.side !== 'hero' || state.hasActed) return false;
  if (unit.abilityReadyRound > state.round) return false;

  if (unit.cls === 'knight') {
    for (const ally of livingUnits(state, 'hero')) {
      if (Math.abs(ally.x - unit.x) + Math.abs(ally.y - unit.y) <= 1) {
        ally.shield += 8;
        pushFloat(state, ally, 'SHIELD +8', '#9fd8ff');
      }
    }
    sfx.heal();
  } else if (unit.cls === 'archer') {
    const foes = livingUnits(state, 'enemy')
      .filter((foe) => canAttackFrom(state, unit, unit.x, unit.y, foe));
    if (!foes.length) return false;
    for (const foe of foes) {
      if (foe.hp <= 0) continue;
      applyDamage(state, foe, 4, 'RAIN -4', '#7ee787');
      // Arrow Rain shoves chain too: pinned foes domino into each other.
      applyShoveSegments(state, simulateShove(state, unit, foe, 1));
    }
    // Arrows find the powder too: kegs in range detonate after the rain.
    const kegsInRange = state.kegs.filter(
      (keg) => canAttackFrom(state, unit, unit.x, unit.y, keg),
    );
    if (kegsInRange.length) {
      applyShoveSegments(state, simulateExplosion(state, kegsInRange, unit));
      sfx.explosion();
    }
    state.banner = { text: 'ARROW RAIN!', sub: 'Every foe in range, shoved a step.', until: state.time + 1.2 };
    sfx.strike();
  } else if (unit.cls === 'pyro') {
    if (!tile) { state.abilityMode = true; return true; }
    const valid = abilityTiles(unit).some((t) => t.x === tile.x && t.y === tile.y);
    if (!valid) return false;
    const kegsBefore = state.kegs.length;
    igniteTile(state, tile.x, tile.y, 5, 'hero');
    if (state.kegs.length < kegsBefore) sfx.explosion();
    state.banner = { text: 'IGNITE! 🔥', sub: 'The grass itself is a weapon.', until: state.time + 1.3 };
    sfx.ignite();
  } else if (unit.cls === 'frostmender') {
    if (!tile) { state.abilityMode = true; return true; }
    const ally = unitAt(state, tile.x, tile.y);
    if (ally && ally.side === 'hero'
      && Math.abs(ally.x - unit.x) + Math.abs(ally.y - unit.y) <= 2) {
      ally.hp = Math.min(ally.maxHp, ally.hp + 11);
      ally.burning = 0;
      ally.soaked = false;
      pushFloat(state, ally, 'MEND +11', '#7ee787');
      spawnBurst(state, ally, '#7ee787', 14);
      sfx.heal();
    } else if (terrainAt(state, tile.x, tile.y) === '~'
      && Math.abs(tile.x - unit.x) + Math.abs(tile.y - unit.y) <= 3) {
      state.tiles[tile.y][tile.x] = 'I';
      pushFloat(state, tile, 'FROZEN FORD!', '#7dd7ff');
      spawnBurst(state, tile, '#b5e2f2', 16);
      sfx.heal();
    } else {
      return false;
    }
  } else if (unit.cls === 'lancer') {
    if (!tile) { state.abilityMode = true; return true; }
    const target = unitAt(state, tile.x, tile.y);
    if (!target || target.side !== 'enemy') return false;
    if (Math.abs(target.x - unit.x) + Math.abs(target.y - unit.y) !== 1) return false;
    const behind = {
      x: target.x + Math.sign(target.x - unit.x),
      y: target.y + Math.sign(target.y - unit.y),
    };
    resolveStrike(state, unit, target, { guaranteed: true });
    const second = unitAt(state, behind.x, behind.y);
    if (second && second.side === 'enemy' && second.id !== target.id) {
      applyDamage(state, second, 7, 'PIERCE -7', '#d8b4fe');
    }
    const kegBehind = kegAt(state, behind.x, behind.y);
    if (kegBehind) {
      applyShoveSegments(state, simulateExplosion(state, [kegBehind], unit));
      sfx.explosion();
    }
    sfx.strike();
  } else {
    return false;
  }

  unit.abilityReadyRound = state.round + 3;
  state.hasActed = true;
  state.abilityMode = false;
  refreshIntents();
  if (!checkEnd()) maybeAutoEnd();
  return true;
}

// ---- enemy activation ---------------------------------------------------

function runEnemyActivation(enemy) {
  if (enemy.hp <= 0 || checkEnd()) return;
  // Execute the telegraphed intent exactly as shown; only replan if the
  // promised target or keg is already gone (the telegraph was broken).
  const shown = state.intents.find((i) => i.unitId === enemy.id);
  let plan = shown ? shown.plan : null;
  if (plan && plan.type === 'strike') {
    const target = state.units.find((u) => u.id === plan.targetId);
    if (!target || target.hp <= 0) plan = null;
  }
  if (plan && plan.type === 'keg'
    && !(state.kegs || []).some((k) => k.id === plan.kegId)) plan = null;
  if (!plan) plan = planEnemyActivation(state, enemy);
  if (plan.type === 'slam') {
    state.banner = { text: 'WARDEN SLAM!', sub: 'Everyone adjacent is shoved.', until: state.time + 1.3 };
    for (const hero of plan.targets) resolveStrike(state, enemy, hero);
    sfx.hazard();
    schedule(1.0, endActivation);
    return;
  }
  if (plan.type === 'hexfire') {
    const kegsBefore = state.kegs.length;
    igniteTile(state, plan.x, plan.y, 4, 'enemy');
    if (state.kegs.length < kegsBefore) sfx.explosion();
    enemy.abilityReadyRound = state.round + 3;
    state.banner = { text: 'HEXFIRE!', sub: 'The hexer sets the grass alight.', until: state.time + 1.2 };
    sfx.ignite();
    schedule(1.0, () => { if (!checkEnd()) endActivation(); });
    return;
  }
  const dest = plan.moveTo;
  if (dest && (dest.x !== enemy.x || dest.y !== enemy.y)) {
    enemy.slideFrom = { x: enemy.x, y: enemy.y, t: 0 };
    enemy.x = dest.x;
    enemy.y = dest.y;
    enemy.movedTiles = dest.cost || 0;
    sfx.move();
    if (terrainAt(state, enemy.x, enemy.y) === '*') {
      applyDamage(state, enemy, 4, 'FIRE -4', '#ff7a45');
      enemy.burning = 2;
    }
  }
  if (plan.type === 'strike' || plan.type === 'keg') {
    schedule(0.65, () => {
      if (plan.type === 'keg') {
        // The band shoots the barrel beside your heroes.
        const keg = state.kegs.find((k) => k.id === plan.kegId);
        if (keg && enemy.hp > 0 && canAttackFrom(state, enemy, enemy.x, enemy.y, keg)) {
          const result = resolveKegStrike(state, enemy, keg);
          if (result.hit) { sfx.explosion(); sfx.hazard(); } else sfx.miss();
        }
      } else {
        const target = state.units.find((u) => u.id === plan.targetId && u.hp > 0);
        if (target && enemy.hp > 0 && canAttackFrom(state, enemy, enemy.x, enemy.y, target)) {
          const result = resolveStrike(state, enemy, target);
          if (result.hit) {
            sfx.strike();
            if (result.preview.kegCount > 0) sfx.explosion();
          } else sfx.miss();
        }
      }
      schedule(0.95, () => { if (!checkEnd()) endActivation(); });
    });
  } else {
    schedule(0.8, () => { if (!checkEnd()) endActivation(); });
  }
}

// ---- view + input -------------------------------------------------------

function currentView() {
  const active = activeUnit();
  const view = {
    active,
    activeId: active ? active.id : -1,
    moveTiles: null,
    attackTiles: null,
    abilityTiles: null,
    hover: state.hover,
    cursor: state.cursor,
    hoverTile: state.hover,
    preview: null,
    previewTarget: null,
    abilityMode: state.abilityMode,
    hasActed: state.hasActed,
    intents: state.intents,
    showHelp: state.showHelp,
  };
  if (active && active.side === 'hero' && state.phase === 'hero') {
    if (state.abilityMode) {
      view.abilityTiles = abilityTiles(active);
    } else {
      if (!state.hasMoved) {
        view.moveTiles = moveRange(state, { ...active, frozen: active.frozenThisTurn }).tiles
          .filter((t) => !(t.x === active.x && t.y === active.y));
      }
      if (!state.hasActed) {
        view.attackTiles = attackRangeFrom(state, active, active.x, active.y);
      }
    }
    const focus = state.hover || state.cursor;
    if (focus && !state.hasActed && !state.abilityMode) {
      const target = unitAt(state, focus.x, focus.y);
      if (target && target.side === 'enemy'
        && canAttackFrom(state, active, active.x, active.y, target)) {
        view.previewTarget = target;
        view.preview = previewStrike(state, active, target);
      } else {
        const keg = kegAt(state, focus.x, focus.y);
        if (keg && canAttackFrom(state, active, active.x, active.y, keg)) {
          view.previewTarget = keg;
          view.preview = previewKegStrike(state, active, keg);
        }
      }
    }
    // Screenshot staging: the cover resolves the strike, then keeps the
    // exact preview that promised it on the panel — impact frame and
    // total in one shot.
    if (state.stagedPreview) {
      view.preview = state.stagedPreview.preview;
      view.previewTarget = state.stagedPreview.target;
      view.impactFrame = true;
    }
    // Focus: with a strike previewed, the move-range wash is noise.
    if (view.preview) view.moveTiles = null;
  }
  return view;
}

function announce(text) {
  statusEl.textContent = text;
}

function confirmTile(tile) {
  if (!tile) return;
  if (state.phase === 'won') { loadLevel(state.levelIndex + 1); return; }
  if (state.phase === 'campaign') { state.kills = 0; loadLevel(0); return; }
  if (state.phase === 'lost') { loadLevel(state.levelIndex); return; }
  if (state.phase !== 'hero') return;
  const active = activeUnit();
  if (!active) return;
  if (state.abilityMode) {
    useAbility(tile);
    return;
  }
  const occupant = unitAt(state, tile.x, tile.y);
  if (occupant && occupant.side === 'enemy' && heroStrike(occupant)) return;
  const keg = kegAt(state, tile.x, tile.y);
  if (keg && heroStrikeKeg(keg)) return;
  if (heroMove(tile)) return;
  sfx.select();
}

function inButton(px, py, button) {
  return px >= button.x && px <= button.x + button.w
    && py >= button.y && py <= button.y + button.h;
}

createInput(canvas, {
  onHover(px, py) {
    const tile = tileAtPixel(px, py, state);
    state.hover = tile;
    if (tile) state.cursor = tile;
  },
  onClick(px, py) {
    if (state.phase === 'won' || state.phase === 'lost' || state.phase === 'campaign') {
      confirmTile({ x: 0, y: 0 });
      return;
    }
    if (inButton(px, py, BUTTONS.endTurn)) {
      if (state.phase === 'hero') endActivation();
      return;
    }
    if (inButton(px, py, BUTTONS.ability)) {
      if (state.phase === 'hero') useAbility(null);
      return;
    }
    confirmTile(tileAtPixel(px, py, state));
  },
  onCursorMove(dx, dy) {
    state.cursor = {
      x: Math.max(0, Math.min(COLS - 1, state.cursor.x + dx)),
      y: Math.max(0, Math.min(ROWS - 1, state.cursor.y + dy)),
    };
    state.hover = state.cursor;
  },
  onConfirm() {
    confirmTile(state.cursor);
  },
  onAbilityKey() {
    if (state.phase === 'hero') useAbility(null);
  },
  onEndTurnKey() {
    if (state.phase === 'hero') endActivation();
  },
  onCancel() {
    state.abilityMode = false;
    state.showHelp = false;
  },
  onHelpKey() {
    state.showHelp = !state.showHelp;
  },
  onMuteKey() {
    setMuted(!isMuted());
  },
  onRestartKey() {
    state.kills = 0;
    loadLevel(state.levelIndex);
  },
  onTabKey() {
    const active = activeUnit();
    if (active) {
      state.cursor = { x: active.x, y: active.y };
      state.hover = state.cursor;
    }
  },
});

// ---- loop ---------------------------------------------------------------

const game = {
  state,
  loadLevel,
  unitByClass,
  setActive,
  addFloat: (x, y, text, color) => pushFloat(state, { x, y }, text, color),
  burst: (x, y, color, n) => spawnBurst(state, { x, y }, color, n),
  // Screenshot staging resolves a real strike through the same code path
  // as a click, so the action frame shows true post-chain state.
  strike: (attackerCls, targetCls) => {
    const attacker = unitByClass(attackerCls);
    const target = unitByClass(targetCls);
    if (!attacker || !target) return null;
    return resolveStrike(state, attacker, target, { guaranteed: true });
  },
  actions: { heroMove, heroStrike, heroStrikeKeg, useAbility, endActivation, confirmTile },
  previewStrike: (a, t) => previewStrike(state, a, t),
  refreshIntents,
  activeUnit,
};
window.__cinderward = game;

loadLevel(0);
if (shotName) {
  stageShot(shotName, game);
  state.timers = [];
  refreshIntents();
}

let last = performance.now();
let painted = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  for (const unit of state.units) {
    if (unit.slideFrom) {
      unit.slideFrom.t += dt * 3.2;
      if (unit.slideFrom.t >= 1) unit.slideFrom = null;
    }
  }
  const due = state.timers.filter((t) => state.time >= t.at);
  state.timers = state.timers.filter((t) => state.time < t.at);
  for (const timer of due) timer.fn();
  state.floats = state.floats.filter((f) => state.time - f.born < f.life);
  state.particles = state.particles.filter((p) => state.time - p.born < p.life);
  state.explosions = state.explosions.filter((e) => state.time - e.born < e.life);

  const view = currentView();
  drawBackdrop(ctx);
  drawBoard(ctx, state, view);
  drawKegs(ctx, state, view);
  drawUnits(ctx, state, view);
  drawEffects(ctx, state);
  drawShoveArrow(ctx, state, view);
  drawAtmosphere(ctx, state);
  drawHud(ctx, state, view);
  painted++;
  if (shotName && painted >= 3) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
