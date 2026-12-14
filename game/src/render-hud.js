// The frame around the fight (v3, slim panel): title and objective up
// top, the turn-order strip of portraits, and a 296px side panel that
// answers the only questions that matter — whose turn, what does this
// hit do (chain, HIGH GROUND and DROP included), where does the chain
// shove land, and which big button ends the turn. When a chain is on,
// the preview card leads with CHAIN xN and the chain-wide total in the
// biggest type on the screen. No log wall, no small print.

import { BOARD_X, BOARD_Y, CLASSES, PANEL_W, PANEL_X, ROWS, TERRAIN, TILE, COLS, VIEW_H, VIEW_W } from './config.js';
import { kegAt, livingUnits, nextActivations, terrainAt } from './board.js';
import { drawPortrait } from './render-units.js';

export const BUTTONS = {
  ability: { x: PANEL_X + 14, y: 584, w: PANEL_W - 28, h: 48 },
  endTurn: { x: PANEL_X + 14, y: 640, w: PANEL_W - 28, h: 54 },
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
  ctx.moveTo(0, 104);
  for (let i = 0; i <= 32; i++) {
    const px = (i / 32) * VIEW_W;
    const peak = 80 + ((i * 37) % 20);
    ctx.lineTo(px - 14, 104);
    ctx.lineTo(px, peak);
    ctx.lineTo(px + 14, 104);
  }
  ctx.lineTo(VIEW_W, 110);
  ctx.lineTo(0, 110);
  ctx.closePath();
  ctx.fill();
  // Board frame: dark wood edge with a brass inner line.
  ctx.fillStyle = '#241407';
  ctx.fillRect(BOARD_X - 7, BOARD_Y - 7, COLS * TILE + 14, ROWS * TILE + 10);
  ctx.strokeStyle = 'rgba(255,183,3,0.65)';
  ctx.lineWidth = 3;
  ctx.strokeRect(BOARD_X - 4, BOARD_Y - 4, COLS * TILE + 8, ROWS * TILE + 6);
}

function drawTitleBar(ctx, state) {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb703';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('🔥 CINDERWARD', 22, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 21px system-ui, sans-serif';
  const level = state.level;
  ctx.fillText(`${level.name}  ·  ROUND ${state.round}`, 22, 64);
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(`⚔ ${level.objective}`, 428, 36);
  ctx.fillStyle = '#b8c7dd';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(level.hint, 428, 64);
  const foes = livingUnits(state, 'enemy').length;
  const heroes = livingUnits(state, 'hero').length;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(`HEROES ${heroes}  ·  FOES ${foes}`, VIEW_W - 22, 36);
  ctx.fillStyle = '#8fa6c4';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(state.phase === 'enemy' ? 'ENEMY TURN…' : 'YOUR MOVE', VIEW_W - 22, 64);
}

function drawTurnOrderStrip(ctx, state) {
  const upcoming = nextActivations(state, 9);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fa6c4';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText('TURN ORDER →', 22, 90);
  let x = 174;
  upcoming.forEach((unit, i) => {
    const r = i === 0 ? 21 : 16;
    const cy = 82;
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
  panelBox(ctx, BOARD_Y, ROWS * TILE);
  if (!active) return;
  const cls = CLASSES[active.cls];
  drawPortrait(ctx, active, PANEL_X + 48, 162, 38);
  ctx.textAlign = 'left';
  ctx.fillStyle = active.side === 'hero' ? '#ffd166' : '#ff8a80';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText(cls.hero.toUpperCase(), PANEL_X + 98, 154);
  ctx.fillStyle = '#dbe7f5';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(`${cls.name} · HP ${active.hp}/${active.maxHp}`, PANEL_X + 98, 182);
  ctx.fillStyle = '#8fa6c4';
  ctx.font = '600 16px system-ui, sans-serif';
  wrapText(ctx, cls.tagline, PANEL_X + 98, 206, PANEL_W - 112, 20);

  // Stat chips: move / range / damage / shove — the tactics at a glance.
  const chips = [
    ['MOVE', `${cls.move}`],
    ['RANGE', cls.rangeMin === cls.rangeMax ? `${cls.rangeMax}` : `${cls.rangeMin}–${cls.rangeMax}`],
    ['DAMAGE', `${cls.damage}`],
    ['SHOVE', `${cls.shove} ▸`],
  ];
  chips.forEach(([label, value], i) => {
    const cx = PANEL_X + 14 + i * 68;
    ctx.fillStyle = 'rgba(35,58,92,0.9)';
    ctx.beginPath();
    ctx.roundRect(cx, 222, 62, 54, 10);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8fa6c4';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText(label, cx + 31, 242);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText(value, cx + 31, 270);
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
    lines.forEach((line, i) => ctx.fillText(line, PANEL_X + 18, 322 + i * 28));
  }

  drawButtons(ctx, state, view);
}

function drawPreviewCard(ctx, state, view) {
  const p = view.preview;
  const target = view.previewTarget;
  const tCls = target.cls ? CLASSES[target.cls] : { name: 'Powder Keg' };
  const chain = p.shove.chain;
  const cardX = PANEL_X + 14;
  const cardW = PANEL_W - 28;
  const cardGrad = ctx.createLinearGradient(cardX, 288, cardX, 540);
  cardGrad.addColorStop(0, p.kegCount ? 'rgba(140,44,6,0.98)' : chain >= 2 ? 'rgba(110,38,8,0.97)' : 'rgba(74,16,16,0.95)');
  cardGrad.addColorStop(1, 'rgba(46,10,14,0.97)');
  ctx.fillStyle = cardGrad;
  ctx.beginPath();
  ctx.roundRect(cardX, 288, cardW, 252, 12);
  ctx.fill();
  ctx.strokeStyle = p.kegCount ? '#ff7a45' : '#ffb703';
  ctx.lineWidth = chain >= 2 || p.kegCount ? 4 : 3;
  ctx.stroke();
  ctx.textAlign = 'left';
  if (p.kegCount && chain >= 2) {
    ctx.fillStyle = '#ffb703';
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText(`💥 KEG ×${p.kegCount} · CHAIN ×${chain}`, cardX + 14, 326);
  } else if (p.kegCount) {
    ctx.fillStyle = '#ffb703';
    ctx.font = '900 25px system-ui, sans-serif';
    ctx.fillText(`💥 POWDER KEG ×${p.kegCount}`, cardX + 14, 326);
  } else if (chain >= 2) {
    // The chain IS the headline: biggest label on the card.
    ctx.fillStyle = '#ffb703';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillText(`⛓ CHAIN SHOVE ×${chain}`, cardX + 14, 326);
  } else {
    ctx.fillStyle = '#ffb3ab';
    ctx.font = '900 21px system-ui, sans-serif';
    ctx.fillText(`STRIKE ${tCls.name.toUpperCase()}`, cardX + 14, 322);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 62px system-ui, sans-serif';
  ctx.fillText(`${p.total}`, cardX + 14, 396);
  const totalW = ctx.measureText(`${p.total}`).width;
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('TOTAL DAMAGE', cardX + 26 + totalW, 370);
  ctx.fillStyle = '#dbe7f5';
  ctx.font = '700 18px system-ui, sans-serif';
  const chainPart = p.shove.hazardDamage - (p.kegDamage || 0);
  const breakdownParts = [
    p.damage ? `${p.damage} hit` : null,
    chainPart ? `${chainPart} chain` : null,
    p.kegDamage ? `${p.kegDamage} keg` : null,
  ].filter(Boolean);
  const breakdown = breakdownParts.join(' + ');
  // v4: never let the breakdown run off the card (the v3 cover clipped
  // "11 hit + 34 chain + 14 keg" at the panel edge). Shrink first, then
  // split into two right-column lines under TOTAL DAMAGE.
  const breakdownW = cardW - totalW - 40;
  ctx.font = '700 15px system-ui, sans-serif';
  if (ctx.measureText(breakdown).width <= breakdownW) {
    ctx.fillText(breakdown, cardX + 26 + totalW, 396);
  } else if (breakdownParts.length >= 2) {
    const first = breakdownParts.slice(0, -1).join(' + ');
    const second = `+ ${breakdownParts[breakdownParts.length - 1]}`;
    ctx.fillText(first, cardX + 26 + totalW, 386);
    ctx.fillText(second, cardX + 26 + totalW, 404);
  } else {
    ctx.fillText(breakdown, cardX + 26 + totalW, 396);
  }
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.fillStyle = p.hitChance >= 85 ? '#7ee787' : '#ffb703';
  ctx.fillText(`${p.hitChance}% TO HIT`, cardX + 14, 428);
  if (p.friendlyDamage > 0) {
    ctx.fillStyle = '#ffb703';
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.fillText(`⚠ FRIENDLY -${p.friendlyDamage}`, cardX + 158, 428);
  } else if (p.coverNote) {
    ctx.fillStyle = '#b8c7dd';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(p.coverNote, cardX + 160, 428);
  }
  let y = 458;
  if (chain >= 2) {
    // Per-body breakdown: who crashes into what, exact numbers.
    ctx.font = '800 14px system-ui, sans-serif';
    for (const seg of p.shove.segments.slice(0, 3)) {
      const name = CLASSES[seg.cls].name
        .replace('Cinder ', '').replace('Ash ', '').toUpperCase();
      // Aggregate repeats (two crashes read CRASH+6) so the line fits
      // the slim panel without losing a point of damage.
      const totals = new Map();
      for (const n of seg.notes) {
        if (n.startsWith('SOAKED')) continue;
        const m = n.match(/^(.*?) \+(\d+)$/);
        if (m) totals.set(m[1], (totals.get(m[1]) || 0) + Number(m[2]));
        else totals.set(n, null);
      }
      const parts = [...totals.entries()]
        .map(([k, v]) => {
          const name = k.replace('INTO THE FIRE', 'FIRE').replace('CHASM FALL', 'CHASM')
            .replace('INTO THE KEG 💥', 'KEG').replace('KEG BLAST', 'BLAST');
          return v === null ? name : `${name}+${v}`;
        })
        .join(' ');
      ctx.fillStyle = seg.side === 'enemy' ? '#ffb703' : '#ff8a80';
      // v4: shrink until the line fits the card; if even 11px overflows,
      // drop trailing payoff tags with an ellipsis instead of clipping
      // mid-word at the panel edge (v3 cover bug).
      let segLine = `▸ ${name} ${seg.damage}${parts ? `  ${parts}` : ''}`;
      let segSize = 14;
      ctx.font = `800 ${segSize}px system-ui, sans-serif`;
      while (segSize > 11 && ctx.measureText(segLine).width > cardW - 28) {
        segSize -= 1;
        ctx.font = `800 ${segSize}px system-ui, sans-serif`;
      }
      while (segLine.includes(' ') && ctx.measureText(segLine).width > cardW - 28) {
        segLine = `${segLine.slice(0, segLine.lastIndexOf(' '))}…`;
      }
      ctx.fillText(segLine, cardX + 14, y);
      ctx.font = '800 14px system-ui, sans-serif';
      y += 25;
    }
  } else if (p.shove.notes.length) {
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffb703';
    ctx.fillText(`▸ ${p.shove.notes.join(' · ')}`, cardX + 14, y);
    y += 28;
  }
  if (p.chainKills > 0) {
    ctx.fillStyle = '#ff5252';
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(
      chain >= 2 ? `☠ ${p.chainKills} DOWN IN THE CHAIN` : '☠ THIS KILLS',
      cardX + 14, Math.min(y + 4, 528),
    );
  } else if (p.reasons.length && y < 522) {
    ctx.fillStyle = '#b8c7dd';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(p.reasons.join(' · '), cardX + 14, y);
  } else if (chain < 2) {
    ctx.fillStyle = '#8fa6c4';
    ctx.font = '700 17px system-ui, sans-serif';
    const seg = p.shove.segments[0];
    ctx.fillText(
      `Foe HP ${target.hp} → ${Math.max(0, target.hp - p.damage - seg.damage)}`,
      cardX + 14, Math.min(y + 2, 528),
    );
  }
}

function drawTerrainCard(ctx, state, tile) {
  const code = terrainAt(state, tile.x, tile.y);
  const terrain = kegAt(state, tile.x, tile.y)
    ? { name: '💥 Powder Keg', blurb: 'Shoot it or slam a foe in: blast 7 + shove, chain-detonates kegs.' }
    : TERRAIN[code];
  ctx.fillStyle = 'rgba(23,42,66,0.92)';
  ctx.beginPath();
  ctx.roundRect(PANEL_X + 14, 288, PANEL_W - 28, 146, 12);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(terrain.name.toUpperCase(), PANEL_X + 30, 328);
  ctx.fillStyle = '#dbe7f5';
  ctx.font = '600 19px system-ui, sans-serif';
  wrapText(ctx, terrain.blurb, PANEL_X + 30, 362, PANEL_W - 60, 26);
  // Objective strip fills the panel: foes left as pips, round, chain tip.
  const foes = livingUnits(state, 'enemy').length;
  ctx.fillStyle = 'rgba(23,42,66,0.92)';
  ctx.beginPath();
  ctx.roundRect(PANEL_X + 14, 448, PANEL_W - 28, 58, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillText(`⚔ FOES LEFT ${foes}`, PANEL_X + 30, 474);
  ctx.fillStyle = '#8fa6c4';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('Domino foes off the terraces.', PANEL_X + 30, 496);
  ctx.fillStyle = 'rgba(60,14,14,0.92)';
  ctx.beginPath();
  ctx.roundRect(PANEL_X + 14, 518, PANEL_W - 28, 52, 12);
  ctx.fill();
  ctx.fillStyle = '#ffb3ab';
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.fillText('⚔ ENEMY INTENT', PANEL_X + 30, 542);
  ctx.fillStyle = '#e8c9c4';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('Red arrows: next hit + damage.', PANEL_X + 30, 562);
  for (let i = 0; i < foes; i++) {
    ctx.fillStyle = '#ff5252';
    ctx.beginPath();
    ctx.arc(PANEL_X + PANEL_W - 34 - i * 20, 466, 7, 0, Math.PI * 2);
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
    ab.x + ab.w / 2, ab.y + 32,
  );
  const eb = BUTTONS.endTurn;
  ctx.fillStyle = active.side === 'hero' ? '#1f7a3d' : 'rgba(40,52,72,0.9)';
  ctx.beginPath();
  ctx.roundRect(eb.x, eb.y, eb.w, eb.h, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(active.side === 'hero' ? 'END TURN  [E]' : 'ENEMY TURN…', eb.x + eb.w / 2, eb.y + 37);
}

function drawBottomHint(ctx, state, view) {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fa6c4';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = '#c8d6ea';
  const text = view.abilityMode
    ? 'ABILITY: click a gold-dashed tile · Esc cancels'
    : 'Click blue = move · red foe = strike + shove · 💥 kegs explode · Q ability · E end · H help';
  ctx.fillText(text, 22, VIEW_H - 5);
}

function drawBanner(ctx, state) {
  const { text, sub } = state.banner;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 46px system-ui, sans-serif';
  const titleW = ctx.measureText(text).width;
  ctx.font = '700 21px system-ui, sans-serif';
  const subW = ctx.measureText(sub || '').width;
  const w = Math.max(titleW, subW, 400) + 64;
  const cx = BOARD_X + (COLS * TILE) / 2;
  ctx.fillStyle = 'rgba(10,14,24,0.88)';
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, BOARD_Y + 6, w, 84, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffb703';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffb703';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(text, cx, BOARD_Y + 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText(sub || '', cx, BOARD_Y + 80);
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
    ctx.font = '76px system-ui, sans-serif';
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
    const cx = VIEW_W / 2 + (i - (heroes.length - 1) / 2) * 152;
    ctx.fillStyle = 'rgba(255,183,3,0.16)';
    ctx.beginPath();
    ctx.arc(cx, 498, 74, 0, Math.PI * 2);
    ctx.fill();
    drawPortrait(ctx, hero, cx, 498, 64);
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
  ctx.font = '600 24px system-ui, sans-serif';
  const lines = [
    '• Heroes and foes act in TURN ORDER (top strip), fastest first.',
    '• On a hero turn: move on BLUE tiles, then strike a RED foe — or',
    '   strike first and move after. Every hit SHOVES the target.',
    '• CHAIN SHOVE: a shoved foe that crashes into another body hurts',
    '   both (+3) and dominoes it onward into the terrain. Line them up!',
    '• Shove foes into WILDFIRE (+6, burning), the CHASM (+12),',
    '   a WALL (+3 crush), across BLACK ICE (slides), into the FORD',
    '   (soaked: next hit +4). The preview card shows exact numbers.',
    '• POWDER KEGS 💥: slam a foe into a barrel — or click the barrel',
    '   itself. Blast 7 + shove; neighbouring kegs chain-detonate.',
    '• HEIGHT: strike downhill +3/level (HIGH GROUND), shove foes',
    '   off a terrace edge for DROP +4/level. Climbing costs +1 move.',
    '• INTENT: red arrows + ⚔ pills telegraph each foe\'s next hit,',
    '   exact damage and target. Break it by shoving them first!',
    '• PINEWOOD gives cover (-2 damage, -25% to be hit). Fire spreads!',
    '• Q = hero ability · E = end turn · Arrows/WASD + Enter play',
    '   without a mouse · R restart map · M mute · H close help.',
    '• Clear all 3 maps. The Warden barely budges — feed the chasm.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 180, 150 + i * 34));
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
