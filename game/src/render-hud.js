// The frame around the fight: title and objective up top, the turn-order
// strip of portraits, and the side panel that answers the only questions
// that matter — whose turn, what does this hit do, where does the chain
// shove land, and which big button ends the turn. When a chain is on,
// the preview card leads with CHAIN xN and the chain-wide total in the
// biggest type on the screen. No log wall, no small print.

import { BOARD_X, BOARD_Y, CLASSES, PANEL_W, PANEL_X, ROWS, TERRAIN, TILE, COLS, VIEW_H, VIEW_W } from './config.js';
import { kegAt, livingUnits, nextActivations, terrainAt } from './board.js';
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
  // Dusk gradient with a warm horizon glow behind the battlefield and a
  // distant pine ridge silhouette, so the board sits in a place.
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#16233c');
  grad.addColorStop(0.5, '#0d1626');
  grad.addColorStop(0.82, '#1c1216');
  grad.addColorStop(1, '#120b10');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const horizon = ctx.createRadialGradient(460, 150, 30, 460, 150, 620);
  horizon.addColorStop(0, 'rgba(255,140,60,0.20)');
  horizon.addColorStop(1, 'rgba(255,120,50,0)');
  ctx.fillStyle = horizon;
  ctx.fillRect(0, 0, VIEW_W, 420);
  ctx.fillStyle = 'rgba(8,16,26,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, 132);
  for (let i = 0; i <= 32; i++) {
    const px = (i / 32) * VIEW_W;
    const peak = 108 + ((i * 37) % 23);
    ctx.lineTo(px - 14, 132);
    ctx.lineTo(px, peak);
    ctx.lineTo(px + 14, 132);
  }
  ctx.lineTo(VIEW_W, 140);
  ctx.lineTo(0, 140);
  ctx.closePath();
  ctx.fill();
  // Board frame: dark wood edge with a brass inner line.
  ctx.fillStyle = '#241407';
  ctx.fillRect(BOARD_X - 9, BOARD_Y - 9, COLS * TILE + 18, ROWS * TILE + 18);
  ctx.strokeStyle = 'rgba(255,183,3,0.65)';
  ctx.lineWidth = 3;
  ctx.strokeRect(BOARD_X - 5, BOARD_Y - 5, COLS * TILE + 10, ROWS * TILE + 10);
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
  panelBox(ctx, BOARD_Y, 550);
  if (!active) return;
  const cls = CLASSES[active.cls];
  drawPortrait(ctx, active, PANEL_X + 56, 192, 46);
  ctx.textAlign = 'left';
  ctx.fillStyle = active.side === 'hero' ? '#ffd166' : '#ff8a80';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillText(cls.hero.toUpperCase(), PANEL_X + 116, 184);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText(`${cls.name} · HP ${active.hp}/${active.maxHp}`, PANEL_X + 116, 216);
  // One stat line, big type — the panel's job is the preview total.
  ctx.fillStyle = '#9fc3e8';
  ctx.font = '800 17px system-ui, sans-serif';
  const range = cls.rangeMin === cls.rangeMax ? `${cls.rangeMax}` : `${cls.rangeMin}–${cls.rangeMax}`;
  ctx.fillText(`MOVE${cls.move} · RNG${range} · DMG${cls.damage} · SHOVE${cls.shove}▸`, PANEL_X + 20, 272);
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(cls.tagline, PANEL_X + 20, 300);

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
  // The card is one huge number and two lines. Everything else the
  // player needs — who crashes, who burns, what the keg does — is drawn
  // on the board itself (rings, lit blast radius, arrow).
  const p = view.preview;
  const target = view.previewTarget;
  const chain = p.shove.chain;
  const cardX = PANEL_X + 16;
  const cardW = PANEL_W - 32;
  const cardGrad = ctx.createLinearGradient(cardX, 320, cardX, 544);
  cardGrad.addColorStop(0, p.kegCount ? 'rgba(140,44,6,0.98)' : chain >= 2 ? 'rgba(110,38,8,0.97)' : 'rgba(74,16,16,0.95)');
  cardGrad.addColorStop(1, 'rgba(46,10,14,0.97)');
  ctx.fillStyle = cardGrad;
  ctx.beginPath();
  ctx.roundRect(cardX, 320, cardW, 224, 14);
  ctx.fill();
  ctx.strokeStyle = p.kegCount ? '#ff7a45' : '#ffb703';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb703';
  ctx.font = '900 25px system-ui, sans-serif';
  const headline = p.kegCount && chain >= 2
    ? `💥 KEG ×${p.kegCount} · CHAIN ×${chain}`
    : p.kegCount
      ? `💥 POWDER KEG ×${p.kegCount}`
      : chain >= 2
        ? `⛓ CHAIN SHOVE ×${chain}`
        : `STRIKE ${CLASSES[target.cls].name.toUpperCase()}`;
  ctx.fillText(headline, cardX + 18, 368);
  // The total, as big as the panel allows.
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 96px system-ui, sans-serif';
  ctx.fillText(`${p.total}`, cardX + 16, 472);
  const totalW = ctx.measureText(`${p.total}`).width;
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('TOTAL', cardX + 30 + totalW, 424);
  ctx.fillText('DAMAGE', cardX + 30 + totalW, 452);
  // Line one: where the total comes from, KEG contribution named.
  const chainPart = p.shove.hazardDamage - p.kegDamage;
  const parts = [];
  if (p.damage) parts.push(`${p.damage} hit`);
  if (chainPart) parts.push(`${chainPart} chain`);
  if (p.kegDamage) parts.push(`${p.kegDamage} KEG 💥`);
  ctx.fillStyle = '#ffe9c9';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(parts.join(' + ') || 'blast only', cardX + 18, 508);
  // Line two: hit chance, kills, friendly-fire warning.
  const bits = [`${p.hitChance}% TO HIT`];
  if (p.chainKills > 0) bits.push(`☠ ${p.chainKills} DOWN`);
  if (p.friendlyDamage > 0) bits.push(`⚠ FRIENDLY -${p.friendlyDamage}`);
  ctx.font = bits.length > 1 ? '900 21px system-ui, sans-serif' : '900 24px system-ui, sans-serif';
  ctx.fillStyle = p.friendlyDamage > 0 ? '#ffb703' : p.hitChance >= 85 ? '#7ee787' : '#ffb703';
  ctx.fillText(bits.join(' · '), cardX + 18, 538);
}

function drawTerrainCard(ctx, state, tile) {
  const code = terrainAt(state, tile.x, tile.y);
  const terrain = kegAt(state, tile.x, tile.y)
    ? { name: '💥 POWDER KEG', blurb: 'Shoot it or slam a foe in: blast 7 + shove, chain-detonates kegs.' }
    : TERRAIN[code];
  ctx.fillStyle = 'rgba(23,42,66,0.92)';
  ctx.beginPath();
  ctx.roundRect(PANEL_X + 16, 320, PANEL_W - 32, 150, 12);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(terrain.name.toUpperCase(), PANEL_X + 32, 362);
  ctx.fillStyle = '#dbe7f5';
  ctx.font = '700 20px system-ui, sans-serif';
  wrapText(ctx, terrain.blurb, PANEL_X + 32, 396, PANEL_W - 64, 27);
  // Objective strip fills the panel: foes left as pips, round, chain tip.
  const foes = livingUnits(state, 'enemy').length;
  ctx.fillStyle = 'rgba(23,42,66,0.92)';
  ctx.beginPath();
  ctx.roundRect(PANEL_X + 16, 482, PANEL_W - 32, 58, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillText(`⚔ FOES LEFT ${foes}`, PANEL_X + 32, 508);
  ctx.fillStyle = '#8fa6c4';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('Line foes up — domino them.', PANEL_X + 32, 530);
  for (let i = 0; i < foes; i++) {
    ctx.fillStyle = '#ff5252';
    ctx.beginPath();
    ctx.arc(PANEL_X + PANEL_W - 36 - i * 20, 500, 7, 0, Math.PI * 2);
    ctx.fill();
  }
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
  ctx.font = '700 19px system-ui, sans-serif';
  const text = view.abilityMode
    ? 'ABILITY: click a gold-dashed tile · Esc cancels'
    : 'Click blue = move · red foe = strike + shove · 💥 kegs explode · Q ability · E end turn · H help';
  ctx.fillText(text, 26, VIEW_H - 14);
}

function drawBanner(ctx, state) {
  const { text, sub } = state.banner;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 54px system-ui, sans-serif';
  const titleW = ctx.measureText(text).width;
  ctx.font = '700 21px system-ui, sans-serif';
  const subW = ctx.measureText(sub || '').width;
  const w = Math.max(titleW, subW, 420) + 70;
  const cx = BOARD_X + (COLS * TILE) / 2;
  ctx.fillStyle = 'rgba(10,14,24,0.88)';
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, 126, w, 96, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffb703';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffb703';
  ctx.font = '900 50px system-ui, sans-serif';
  ctx.fillText(text, cx, 180);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText(sub || '', cx, 212);
  ctx.restore();
}

function drawEndOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(5,9,16,0.88)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const won = state.phase !== 'lost';
  if (won) {
    // Warm victory glow and falling ember confetti behind the heroes.
    const glow = ctx.createRadialGradient(VIEW_W / 2, 330, 40, VIEW_W / 2, 330, 560);
    glow.addColorStop(0, 'rgba(255,170,60,0.28)');
    glow.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const colors = ['#ffb703', '#ff7a45', '#7ee787', '#7dd7ff', '#ffd166', '#f472b6'];
    for (let i = 0; i < 90; i++) {
      const seed = Math.sin(i * 127.1) * 43758.5453;
      const frac = seed - Math.floor(seed);
      const seed2 = Math.sin(i * 311.7) * 12543.123;
      const frac2 = seed2 - Math.floor(seed2);
      const fall = (frac2 + state.time * (0.03 + frac * 0.04)) % 1;
      const cx = frac * VIEW_W + Math.sin(state.time * 2 + i) * 12;
      const cy = fall * (VIEW_H + 40) - 20;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(state.time * (1 + frac * 2) + i);
      ctx.fillStyle = colors[i % colors.length];
      ctx.globalAlpha = 0.55 + frac * 0.45;
      ctx.fillRect(-5, -2.5, 10, 5);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = 'center';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.fillStyle = won ? '#ffd166' : '#ff5252';
  ctx.strokeStyle = 'rgba(30,14,0,0.9)';
  ctx.lineWidth = 8;
  const title = state.phase === 'campaign' ? 'THE CROWN IS YOURS!' : won ? 'VICTORY!' : 'THE BAND PREVAILS';
  ctx.strokeText(title, VIEW_W / 2, 250);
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
    ctx.font = '84px system-ui, sans-serif';
    const stars = state.round <= 4 ? '★★★' : state.round <= 7 ? '★★☆' : '★☆☆';
    ctx.fillStyle = '#ffb703';
    ctx.strokeStyle = 'rgba(30,14,0,0.85)';
    ctx.lineWidth = 6;
    ctx.strokeText(stars, VIEW_W / 2, 402);
    ctx.fillText(stars, VIEW_W / 2, 402);
  }
  // The surviving heroes line up big under the banner.
  const heroes = livingUnits(state, 'hero');
  heroes.forEach((hero, i) => {
    const cx = VIEW_W / 2 + (i - (heroes.length - 1) / 2) * 164;
    ctx.fillStyle = 'rgba(255,183,3,0.16)';
    ctx.beginPath();
    ctx.arc(cx, 498, 80, 0, Math.PI * 2);
    ctx.fill();
    drawPortrait(ctx, hero, cx, 498, 70);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 21px system-ui, sans-serif';
    ctx.fillText(CLASSES[hero.cls].hero, cx, 592);
    ctx.fillStyle = '#7ee787';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText(`HP ${hero.hp}`, cx, 616);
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
  ctx.font = '600 22px system-ui, sans-serif';
  const lines = [
    '• Heroes and foes act in TURN ORDER (top strip), fastest first.',
    '• On a hero turn: move on BLUE tiles, then strike a RED foe — or',
    '   strike first and move after. Every hit SHOVES the target.',
    '• CHAIN SHOVE: a shoved foe that crashes into another body hurts',
    '   both (+3) and dominoes it onward into the terrain. Line them up!',
    '• POWDER KEGS 💥: slam a foe into a barrel — or click the barrel',
    '   to shoot it. Blast 7 + shove to EVERYONE within a tile, friend',
    '   or foe, and neighbouring kegs chain-detonate. Preview is exact.',
    '• Shove foes into WILDFIRE (+6, burning), the CHASM (+12),',
    '   a WALL (+3 crush), across BLACK ICE (slides), into the FORD',
    '   (soaked: next hit +4). The preview card shows exact numbers.',
    '• PINEWOOD gives cover (-2 damage, -25% to be hit).',
    '   HIGHLAND gives +2 damage and +1 range. Fire spreads!',
    '• Q = hero ability · E = end turn · Arrows/WASD + Enter play',
    '   without a mouse · R restart map · M mute · H close help.',
    '• Clear all 3 maps. The Warden barely budges — feed the chasm.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 180, 162 + i * 36));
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
