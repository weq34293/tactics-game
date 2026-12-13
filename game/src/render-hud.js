// The frame around the fight: title and objective up top, the turn-order
// strip of portraits, and the side panel that answers the only questions
// that matter — whose turn, what does this hit do, where does the shove
// land, and which big button ends the turn. No log wall, no small print.

import { BOARD_X, CLASSES, PANEL_W, PANEL_X, TERRAIN, TILE, COLS, VIEW_H, VIEW_W } from './config.js';
import { livingUnits, nextActivations, terrainAt } from './board.js';
import { drawPortrait } from './render-units.js';

export const BUTTONS = {
  ability: { x: PANEL_X + 16, y: 556, w: PANEL_W - 32, h: 52 },
  endTurn: { x: PANEL_X + 16, y: 618, w: PANEL_W - 32, h: 60 },
};

export function drawHud(ctx, state, view) {
  drawTitleBar(ctx, state);
  drawTurnOrderStrip(ctx, state);
  const ended = state.phase === 'won' || state.phase === 'lost' || state.phase === 'campaign';
  if (!ended && !view.showHelp) {
    drawSidePanel(ctx, state, view);
    drawBottomHint(ctx, state, view);
  }
  if (state.banner && state.time < state.banner.until) drawBanner(ctx, state);
  if (state.phase === 'won' || state.phase === 'lost' || state.phase === 'campaign') {
    drawEndOverlay(ctx, state);
  }
  if (view.showHelp) drawHelpOverlay(ctx);
}

export function drawBackdrop(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#101c30');
  grad.addColorStop(0.55, '#0b1424');
  grad.addColorStop(1, '#160f14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.strokeStyle = 'rgba(255,183,3,0.5)';
  ctx.lineWidth = 3;
  ctx.strokeRect(BOARD_X - 5, 125, COLS * TILE + 10, 7 * TILE + 10);
}

function drawTitleBar(ctx, state) {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb703';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('🔥 CINDERWARD', 26, 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 21px system-ui, sans-serif';
  const level = state.level;
  ctx.fillText(`${level.name}  ·  ROUND ${state.round}`, 26, 72);
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(`⚔ ${level.objective}`, 452, 42);
  ctx.fillStyle = '#b8c7dd';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(level.hint, 452, 72);
  const foes = livingUnits(state, 'enemy').length;
  const heroes = livingUnits(state, 'hero').length;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(`HEROES ${heroes}  ·  FOES ${foes}`, VIEW_W - 26, 42);
  ctx.fillStyle = '#8fa6c4';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(state.phase === 'enemy' ? 'ENEMY TURN…' : 'YOUR MOVE', VIEW_W - 26, 72);
}

function drawTurnOrderStrip(ctx, state) {
  const upcoming = nextActivations(state, 9);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fa6c4';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText('TURN ORDER →', 26, 112);
  let x = 186;
  upcoming.forEach((unit, i) => {
    const r = i === 0 ? 24 : 19;
    const cy = 104;
    if (i === 0) {
      ctx.fillStyle = 'rgba(255,183,3,0.25)';
      ctx.beginPath();
      ctx.arc(x, cy, r + 7, 0, Math.PI * 2);
      ctx.fill();
    }
    drawPortrait(ctx, unit, x, cy, r);
    x += r * 2 + 16;
    if (i < upcoming.length - 1) {
      ctx.fillStyle = '#5b7294';
      ctx.font = '900 18px system-ui, sans-serif';
      ctx.fillText('›', x - 15, cy + 6);
    }
  });
}

function panelBox(ctx, y, h) {
  ctx.fillStyle = 'rgba(13,24,42,0.96)';
  ctx.beginPath();
  ctx.roundRect(PANEL_X, y, PANEL_W, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,160,210,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawSidePanel(ctx, state, view) {
  const active = view.active;
  panelBox(ctx, 130, 548);
  if (!active) return;
  const cls = CLASSES[active.cls];
  drawPortrait(ctx, active, PANEL_X + 52, 188, 42);
  ctx.textAlign = 'left';
  ctx.fillStyle = active.side === 'hero' ? '#ffd166' : '#ff8a80';
  ctx.font = '900 29px system-ui, sans-serif';
  ctx.fillText(cls.hero.toUpperCase(), PANEL_X + 108, 180);
  ctx.fillStyle = '#dbe7f5';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(`${cls.name} · HP ${active.hp}/${active.maxHp}`, PANEL_X + 108, 208);
  ctx.fillStyle = '#8fa6c4';
  ctx.font = '600 16px system-ui, sans-serif';
  wrapText(ctx, cls.tagline, PANEL_X + 108, 232, PANEL_W - 124, 20);

  // Stat chips: move / range / damage / shove — the tactics at a glance.
  const chips = [
    ['MOVE', `${cls.move}`],
    ['RANGE', cls.rangeMin === cls.rangeMax ? `${cls.rangeMax}` : `${cls.rangeMin}–${cls.rangeMax}`],
    ['DAMAGE', `${cls.damage}`],
    ['SHOVE', `${cls.shove} ▸`],
  ];
  chips.forEach(([label, value], i) => {
    const cx = PANEL_X + 16 + i * 77;
    ctx.fillStyle = 'rgba(35,58,92,0.9)';
    ctx.beginPath();
    ctx.roundRect(cx, 250, 70, 56, 10);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8fa6c4';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText(label, cx + 35, 270);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText(value, cx + 35, 298);
  });

  if (view.preview && view.previewTarget) {
    drawPreviewCard(ctx, state, view);
  } else if (view.hoverTile) {
    drawTerrainCard(ctx, state, view.hoverTile);
  } else {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#dbe7f5';
    ctx.font = '700 19px system-ui, sans-serif';
    const lines = active.side === 'hero'
      ? ['Click a BLUE tile to move.', 'Click a RED foe to strike + shove.', 'Hover a foe to preview the shove.']
      : ['The ash band is moving…', 'They shove back. Mind the fire.'];
    lines.forEach((line, i) => ctx.fillText(line, PANEL_X + 20, 352 + i * 28));
  }

  drawButtons(ctx, state, view);
}

function drawPreviewCard(ctx, state, view) {
  const p = view.preview;
  const target = view.previewTarget;
  const tCls = CLASSES[target.cls];
  ctx.fillStyle = 'rgba(74,16,16,0.92)';
  ctx.beginPath();
  ctx.roundRect(PANEL_X + 16, 320, PANEL_W - 32, 224, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffb703';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb3ab';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillText(`STRIKE ${tCls.name.toUpperCase()}`, PANEL_X + 32, 352);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText(`${p.total}`, PANEL_X + 32, 410);
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('TOTAL DAMAGE', PANEL_X + 118, 390);
  ctx.fillStyle = '#dbe7f5';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(`${p.damage} hit + ${p.shove.hazardDamage} hazard`, PANEL_X + 118, 416);
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillStyle = p.hitChance >= 85 ? '#7ee787' : '#ffb703';
  ctx.fillText(`${p.hitChance}% TO HIT`, PANEL_X + 32, 450);
  if (p.coverNote) {
    ctx.fillStyle = '#b8c7dd';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(p.coverNote, PANEL_X + 196, 450);
  }
  ctx.font = '800 20px system-ui, sans-serif';
  let y = 482;
  if (p.shove.notes.length) {
    ctx.fillStyle = '#ffb703';
    ctx.fillText(`▸ ${p.shove.notes.join(' · ')}`, PANEL_X + 32, y);
    y += 28;
  }
  if (p.reasons.length) {
    ctx.fillStyle = '#b8c7dd';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(p.reasons.join(' · '), PANEL_X + 32, y);
    y += 26;
  }
  if (p.kills) {
    ctx.fillStyle = '#ff5252';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillText('☠ THIS KILLS', PANEL_X + 32, Math.min(y + 6, 536));
  } else {
    ctx.fillStyle = '#8fa6c4';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(`Foe HP ${target.hp} → ${Math.max(0, target.hp - p.total)}`, PANEL_X + 32, Math.min(y + 4, 536));
  }
}

function drawTerrainCard(ctx, state, tile) {
  const code = terrainAt(state, tile.x, tile.y);
  const terrain = TERRAIN[code];
  ctx.fillStyle = 'rgba(23,42,66,0.92)';
  ctx.beginPath();
  ctx.roundRect(PANEL_X + 16, 320, PANEL_W - 32, 150, 12);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(terrain.name.toUpperCase(), PANEL_X + 32, 360);
  ctx.fillStyle = '#dbe7f5';
  ctx.font = '600 19px system-ui, sans-serif';
  wrapText(ctx, terrain.blurb, PANEL_X + 32, 394, PANEL_W - 64, 26);
}

function drawButtons(ctx, state, view) {
  const active = view.active;
  const cls = CLASSES[active.cls];
  const ready = active.side === 'hero' && active.abilityReadyRound <= state.round && !view.hasActed;
  const ab = BUTTONS.ability;
  ctx.fillStyle = view.abilityMode ? '#ffb703' : ready ? '#7a4a12' : 'rgba(40,52,72,0.9)';
  ctx.beginPath();
  ctx.roundRect(ab.x, ab.y, ab.w, ab.h, 12);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = view.abilityMode ? '#241a02' : '#ffffff';
  ctx.font = '900 22px system-ui, sans-serif';
  const cd = active.abilityReadyRound - state.round;
  ctx.fillText(
    active.side === 'hero'
      ? `✦ ${cls.ability.toUpperCase()}  [Q]${cd > 0 ? `  (${cd})` : ''}`
      : `✦ ${cls.ability.toUpperCase()}`,
    ab.x + ab.w / 2, ab.y + 34,
  );
  const eb = BUTTONS.endTurn;
  ctx.fillStyle = active.side === 'hero' ? '#1f7a3d' : 'rgba(40,52,72,0.9)';
  ctx.beginPath();
  ctx.roundRect(eb.x, eb.y, eb.w, eb.h, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(active.side === 'hero' ? 'END TURN  [E]' : 'ENEMY TURN…', eb.x + eb.w / 2, eb.y + 40);
}

function drawBottomHint(ctx, state, view) {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fa6c4';
  ctx.font = '700 18px system-ui, sans-serif';
  const text = view.abilityMode
    ? 'ABILITY: click a gold-dashed tile · Esc cancels'
    : 'Click blue = move · red foe = strike + shove · Q ability · E end turn · Arrows + Enter work too · H help';
  ctx.fillText(text, 26, VIEW_H - 14);
}

function drawBanner(ctx, state) {
  const { text, sub } = state.banner;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 58px system-ui, sans-serif';
  const titleW = ctx.measureText(text).width;
  ctx.font = '700 21px system-ui, sans-serif';
  const subW = ctx.measureText(sub || '').width;
  const w = Math.max(titleW, subW, 420) + 70;
  const cx = BOARD_X + (COLS * TILE) / 2;
  ctx.fillStyle = 'rgba(10,14,24,0.88)';
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, 150, w, 108, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffb703';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffb703';
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillText(text, cx, 208);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText(sub || '', cx, 240);
  ctx.restore();
}

function drawEndOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(5,9,16,0.9)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  const won = state.phase !== 'lost';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.fillStyle = won ? '#ffd166' : '#ff5252';
  const title = state.phase === 'campaign' ? 'THE CROWN IS YOURS!' : won ? 'VICTORY!' : 'THE BAND PREVAILS';
  ctx.fillText(title, VIEW_W / 2, 250);
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  const sub = state.phase === 'campaign'
    ? 'The Warden fell. The embergrass is safe — thanks to the hazards.'
    : won
      ? `${state.level.name} cleared in ${state.round} rounds · ${state.kills} foes down`
      : 'Your heroes fell. The ground was on their side — use it.';
  ctx.fillText(sub, VIEW_W / 2, 310);
  if (won) {
    ctx.font = '64px system-ui, sans-serif';
    const stars = state.round <= 4 ? '★★★' : state.round <= 7 ? '★★☆' : '★☆☆';
    ctx.fillStyle = '#ffb703';
    ctx.fillText(stars, VIEW_W / 2, 400);
  }
  // The surviving heroes line up under the banner.
  const heroes = livingUnits(state, 'hero');
  heroes.forEach((hero, i) => {
    const cx = VIEW_W / 2 + (i - (heroes.length - 1) / 2) * 130;
    drawPortrait(ctx, hero, cx, 500, 52);
    ctx.fillStyle = '#dbe7f5';
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.fillText(CLASSES[hero.cls].hero, cx, 578);
    ctx.fillStyle = '#7ee787';
    ctx.fillText(`HP ${hero.hp}`, cx, 604);
  });
  ctx.fillStyle = '#1f7a3d';
  ctx.beginPath();
  ctx.roundRect(VIEW_W / 2 - 210, 632, 420, 62, 14);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 27px system-ui, sans-serif';
  const cta = state.phase === 'campaign' ? 'PLAY AGAIN  [Enter]' : won ? 'NEXT MAP  [Enter]' : 'TRY AGAIN  [Enter]';
  ctx.fillText(cta, VIEW_W / 2, 673);
}

function drawHelpOverlay(ctx) {
  ctx.fillStyle = 'rgba(5,9,16,0.9)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb703';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText('HOW CINDERWARD WORKS', 180, 110);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 24px system-ui, sans-serif';
  const lines = [
    '• Heroes and foes act in TURN ORDER (top strip), fastest first.',
    '• On a hero turn: move on BLUE tiles, then strike a RED foe — or',
    '   strike first and move after. Every hit SHOVES the target.',
    '• Shove foes into WILDFIRE (+6, burning), the CHASM (+12),',
    '   a WALL (+3 crush), across BLACK ICE (slides), into the FORD',
    '   (soaked: next hit +4). The preview card shows exact numbers.',
    '• PINEWOOD gives cover (-2 damage, -25% to be hit).',
    '   HIGHLAND gives +2 damage and +1 range. Fire spreads!',
    '• Q = hero ability · E = end turn · Arrows/WASD + Enter play',
    '   without a mouse · R restart map · M mute · H close help.',
    '• Clear all 3 maps. The Warden barely budges — feed the chasm.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 180, 170 + i * 40));
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}
