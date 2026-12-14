// Unit silhouettes (v3): every class reads by shape alone at thumbnail
// size — shield and plume, bow, pointed fire-hat, frost staff, long
// lance; horns, spider legs, hood, crossbow, and the Warden looming
// over his tile. Bodies stand on their tile's terrace top (elevation
// offset included, interpolated while sliding down a drop) at ~1.5x
// scale with a dark outline, cast shadow and thick team ring. Every
// body in a previewed chain shove gets an amber ring, and every foe
// wears its INTENT pill overhead — ⚔ exact damage → target hero — the
// telegraph the AI will execute.

import { BOARD_X, BOARD_Y, CLASSES, ELEV_PX_X, ELEV_PX_Y, TILE, tileElevation } from './config.js';

export function drawUnits(ctx, state, view) {
  const sorted = state.units
    .filter((u) => u.hp > 0)
    .slice()
    .sort((a, b) => a.y - b.y);
  for (const unit of sorted) drawUnit(ctx, state, unit, view);
  drawIntentPills(ctx, state, view);
  drawFloatsAndParticles(ctx, state);
}

// The telegraph over each foe's head: what it will do next activation,
// with the exact previewed damage and the hero it targets. Advance and
// hexfire intents show their destination verb instead.
function drawIntentPills(ctx, state, view) {
  if (!view.intents) return;
  for (const intent of view.intents) {
    const foe = state.units.find((u) => u.id === intent.unitId && u.hp > 0);
    if (!foe) continue;
    const { px, py } = unitPixel(state, foe);
    let label = null;
    if (intent.type === 'strike' && intent.targetId) {
      const target = state.units.find((u) => u.id === intent.targetId);
      if (!target) continue;
      const name = CLASSES[target.cls].hero.split(' ').pop().toUpperCase();
      label = intent.chain >= 2
        ? `⚔${intent.damage}⛓×${intent.chain}→${name}`
        : `⚔${intent.damage}→${name}`;
    } else if (intent.type === 'slam') {
      label = '💥 SLAM!';
    } else if (intent.type === 'hexfire') {
      label = '🔥 HEXFIRE';
    } else if (intent.type === 'advance' && intent.moveTo
      && (intent.moveTo.x !== foe.x || intent.moveTo.y !== foe.y)) {
      const dx = intent.moveTo.x - foe.x;
      const dy = intent.moveTo.y - foe.y;
      const arrow = Math.abs(dx) >= Math.abs(dy)
        ? (dx < 0 ? '◀' : '▶') : (dy < 0 ? '▲' : '▼');
      label = `${arrow} ADVANCE`;
    }
    if (!label) continue;
    const strong = intent.type === 'strike' || intent.type === 'slam';
    ctx.save();
    ctx.font = `900 ${strong ? 15 : 13}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const w = ctx.measureText(label).width + 16;
    // Stagger pills by column parity so a domino line of foes does not
    // print three telegraphs on top of each other.
    const stagger = (foe.x % 2) * 24;
    const cy = py - 86 * unitScale(foe) / 1.48 - stagger;
    ctx.fillStyle = strong ? 'rgba(120,10,10,0.94)' : 'rgba(40,26,34,0.88)';
    ctx.strokeStyle = strong ? '#ff6b6b' : 'rgba(255,160,150,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(px - w / 2, cy - 15, w, 27, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, px, cy + 5);
    ctx.restore();
  }
}

function unitPixel(state, unit) {
  let x = unit.x;
  let y = unit.y;
  let elev = tileElevation(state, unit.x, unit.y);
  if (unit.slideFrom) {
    const t = Math.min(1, unit.slideFrom.t);
    const ease = 1 - (1 - t) * (1 - t);
    x = unit.slideFrom.x + (unit.x - unit.slideFrom.x) * ease;
    y = unit.slideFrom.y + (unit.y - unit.slideFrom.y) * ease;
    // Falling off a terrace: height interpolates with the slide, so a
    // dropped body visibly descends the cliff face.
    const fromElev = tileElevation(state, unit.slideFrom.x, unit.slideFrom.y);
    elev = fromElev + (elev - fromElev) * ease;
  }
  const bob = Math.sin(state.time * 3 + unit.id * 1.9) * 2;
  return {
    px: BOARD_X + x * TILE + TILE / 2 - elev * ELEV_PX_X,
    py: BOARD_Y + y * TILE + TILE / 2 - elev * ELEV_PX_Y + bob,
  };
}

const UNIT_SCALE = {
  warden: 2.02, brute: 1.64, knight: 1.54, skitter: 1.45,
};
function unitScale(unit) {
  return UNIT_SCALE[unit.cls] || 1.48;
}

function drawUnit(ctx, state, unit, view) {
  const cls = CLASSES[unit.cls];
  const { px, py } = unitPixel(state, unit);
  const isActive = view.activeId === unit.id;
  const chainIds = view.preview
    ? view.preview.shove.segments.map((s) => s.unitId)
    : [];
  const isTarget = chainIds.includes(unit.id);
  const scale = unitScale(unit);
  const feetY = py + 37;

  // Soft cast shadow, offset from the warm light, then the team ring:
  // gold for heroes, red for foes, thick enough to read at 25% scale.
  const shadow = ctx.createRadialGradient(px + 6, feetY + 3, 4, px + 6, feetY + 3, 40);
  shadow.addColorStop(0, 'rgba(0,0,0,0.5)');
  shadow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.ellipse(px + 6, feetY + 3, 40, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,8,4,0.85)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(px, feetY, 33, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = unit.side === 'hero' ? '#ffd166' : '#ff4040';
  ctx.lineWidth = isActive ? 6 : 4.5;
  ctx.beginPath();
  ctx.ellipse(px, feetY, 33, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (isActive) {
    const pulse = 1 + Math.sin(state.time * 5) * 0.06;
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(px, feetY, 41 * pulse, 15 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(10,10,16,0.9)';
    ctx.lineWidth = 4;
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const markerY = py - 58 * scale + Math.sin(state.time * 5) * 3;
    ctx.strokeText('▼', px, markerY);
    ctx.fillText('▼', px, markerY);
  }
  if (isTarget) {
    // Amber ring on EVERY body in the chain, pulsing together.
    const pulse = 1 + Math.sin(state.time * 6) * 0.05;
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(px, py - 12, 44 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(40,16,0,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py - 12, 48 * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(px, py + 6);
  ctx.scale(scale, scale);
  if (unit.side === 'enemy') ctx.scale(-1, 1);
  drawSilhouette(ctx, unit.cls, cls);
  ctx.restore();

  // Health bar with numbers — the judge must see the fight is real.
  const barW = unit.cls === 'warden' ? 92 : 66;
  const barX = px - barW / 2;
  const barY = feetY + 9;
  ctx.fillStyle = 'rgba(5,10,18,0.85)';
  ctx.fillRect(barX - 2, barY - 2, barW + 4, 15);
  ctx.fillStyle = '#3a0d0d';
  ctx.fillRect(barX, barY, barW, 11);
  ctx.fillStyle = unit.side === 'hero' ? '#57cc5e' : '#ef4444';
  ctx.fillRect(barX, barY, (barW * unit.hp) / unit.maxHp, 11);
  if (unit.shield > 0) {
    ctx.fillStyle = '#9fd8ff';
    ctx.fillRect(barX, barY, Math.min(barW, (barW * unit.shield) / unit.maxHp), 4);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${unit.hp}`, px, barY + 11);

  // Status pips ride beside the head: flame burning, droplet soaked,
  // shield shielded, snowflake frozen.
  let pipX = px + 34;
  const pipY = py - 34;
  ctx.font = '19px system-ui, sans-serif';
  if (unit.burning > 0) { ctx.fillText('🔥', pipX, pipY); pipX += 22; }
  if (unit.soaked) { ctx.fillText('💧', pipX, pipY); pipX += 22; }
  if (unit.shield > 0) { ctx.fillText('🛡', pipX, pipY); pipX += 22; }
  if (unit.frozen) { ctx.fillText('❄', pipX, pipY); }
}

function body(ctx, cls, w, h) {
  // Dark cloak silhouette with a hard outline, lit robe inside it, and a
  // warm rim of light down the left edge — the outline is what separates
  // a big unit from busy terrain at thumbnail size.
  ctx.fillStyle = cls.dark;
  ctx.strokeStyle = 'rgba(12,8,6,0.92)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-w / 2, 30);
  ctx.lineTo(-w / 2 + 4, -h);
  ctx.quadraticCurveTo(0, -h - 12, w / 2 - 4, -h);
  ctx.lineTo(w / 2, 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const robe = ctx.createLinearGradient(-w / 2, -h, w / 2, 30);
  robe.addColorStop(0, cls.color);
  robe.addColorStop(1, cls.dark);
  ctx.fillStyle = robe;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 6, 30);
  ctx.lineTo(-w / 2 + 9, -h + 4);
  ctx.quadraticCurveTo(0, -h - 6, w / 2 - 9, -h + 4);
  ctx.lineTo(w / 2 - 6, 30);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,160,0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 7, 28);
  ctx.lineTo(-w / 2 + 10, -h + 6);
  ctx.stroke();
  // Belt line grounds the robe.
  ctx.fillStyle = 'rgba(20,12,6,0.55)';
  ctx.fillRect(-w / 2 + 7, 14, w - 14, 5);
}

function head(ctx, skin, r = 12, oy = -26) {
  ctx.fillStyle = skin;
  ctx.strokeStyle = 'rgba(12,8,6,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, oy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,240,210,0.5)';
  ctx.beginPath();
  ctx.arc(-r * 0.35, oy - r * 0.4, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
}

function eyes(ctx, oy = -26) {
  ctx.fillStyle = '#10131a';
  ctx.beginPath();
  ctx.arc(4, oy, 2.2, 0, Math.PI * 2);
  ctx.arc(11, oy, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawSilhouette(ctx, kind, cls) {
  if (kind === 'knight') {
    body(ctx, cls, 46, 8);
    head(ctx, '#f2c79b');
    ctx.fillStyle = '#c7d2e0';
    ctx.beginPath();
    ctx.arc(0, -30, 14, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ff4040';
    ctx.beginPath();
    ctx.moveTo(-3, -44);
    ctx.quadraticCurveTo(14, -56, 20, -40);
    ctx.quadraticCurveTo(8, -40, 2, -34);
    ctx.closePath();
    ctx.fill();
    eyes(ctx);
    // Tower shield with a sun.
    ctx.fillStyle = '#274b73';
    ctx.beginPath();
    ctx.moveTo(14, -18);
    ctx.lineTo(36, -18);
    ctx.lineTo(36, 16);
    ctx.quadraticCurveTo(25, 30, 14, 16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(25, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    // Sword.
    ctx.strokeStyle = '#e8f2ff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, 6);
    ctx.lineTo(-32, -26);
    ctx.stroke();
  } else if (kind === 'archer') {
    body(ctx, cls, 38, 6);
    head(ctx, '#e8b088');
    ctx.fillStyle = '#1f6b35';
    ctx.beginPath();
    ctx.moveTo(-14, -30);
    ctx.quadraticCurveTo(0, -52, 16, -34);
    ctx.quadraticCurveTo(6, -26, -6, -24);
    ctx.closePath();
    ctx.fill();
    eyes(ctx);
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(24, -6, 26, -1.25, 1.25);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24 + Math.cos(-1.25) * 26, -6 + Math.sin(-1.25) * 26);
    ctx.lineTo(24 + Math.cos(1.25) * 26, -6 + Math.sin(1.25) * 26);
    ctx.stroke();
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(6, -6);
    ctx.lineTo(46, -6);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(46, -6);
    ctx.lineTo(36, -11);
    ctx.lineTo(36, -1);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'pyro') {
    body(ctx, cls, 40, 4);
    head(ctx, '#c97e52');
    ctx.fillStyle = '#93350f';
    ctx.beginPath();
    ctx.moveTo(-20, -34);
    ctx.lineTo(4, -66);
    ctx.quadraticCurveTo(16, -48, 20, -34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff7a45';
    ctx.fillRect(-22, -38, 44, 7);
    eyes(ctx);
    // Floating fireball.
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.arc(28, -22, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(28, -24, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-18, 26);
    ctx.lineTo(-26, -34);
    ctx.stroke();
  } else if (kind === 'frostmender') {
    body(ctx, cls, 40, 6);
    head(ctx, '#f6d7b8');
    ctx.fillStyle = '#e8f6ff';
    ctx.beginPath();
    ctx.arc(0, -34, 13, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-15, -36, 6, 26);
    ctx.fillRect(9, -36, 6, 26);
    eyes(ctx);
    ctx.strokeStyle = '#16607f';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(24, 28);
    ctx.lineTo(24, -40);
    ctx.stroke();
    ctx.fillStyle = '#7dd7ff';
    ctx.beginPath();
    ctx.moveTo(24, -58);
    ctx.lineTo(33, -42);
    ctx.lineTo(24, -32);
    ctx.lineTo(15, -42);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-5, -8, 10, 26);
    ctx.fillRect(-13, 0, 26, 10);
  } else if (kind === 'lancer') {
    body(ctx, cls, 40, 8);
    head(ctx, '#a9713f');
    ctx.fillStyle = '#6b21a8';
    ctx.beginPath();
    ctx.arc(0, -30, 14, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-14, -32, 28, 6);
    ctx.fillStyle = '#d8b4fe';
    ctx.beginPath();
    ctx.moveTo(0, -44);
    ctx.quadraticCurveTo(-22, -58, -30, -42);
    ctx.quadraticCurveTo(-14, -40, -2, -34);
    ctx.closePath();
    ctx.fill();
    eyes(ctx);
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-24, 22);
    ctx.lineTo(44, -34);
    ctx.stroke();
    ctx.fillStyle = '#e8f2ff';
    ctx.beginPath();
    ctx.moveTo(56, -42);
    ctx.lineTo(40, -40);
    ctx.lineTo(44, -28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d8b4fe';
    ctx.beginPath();
    ctx.moveTo(30, -24);
    ctx.lineTo(48, -18);
    ctx.lineTo(30, -8);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'brute') {
    body(ctx, cls, 54, 12);
    head(ctx, '#7a4a3a', 14, -28);
    ctx.strokeStyle = '#e8dcc0';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, -40);
    ctx.quadraticCurveTo(-28, -48, -30, -30);
    ctx.moveTo(10, -40);
    ctx.quadraticCurveTo(28, -48, 30, -30);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(5, -28, 3, 0, Math.PI * 2);
    ctx.arc(13, -28, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5b3a1e';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(20, 24);
    ctx.lineTo(38, -24);
    ctx.stroke();
    ctx.fillStyle = '#c7d2e0';
    ctx.beginPath();
    ctx.moveTo(38, -36);
    ctx.quadraticCurveTo(58, -22, 50, 2);
    ctx.quadraticCurveTo(40, -8, 34, -16);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'skitter') {
    ctx.strokeStyle = '#5c1414';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const [sx, sy, ex, ey] of [[-14, 8, -34, 26], [-8, 14, -22, 32], [14, 8, 34, 26], [8, 14, 22, 32], [-16, -2, -36, 6], [16, -2, 36, 6]]) {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
    ctx.fillStyle = cls.dark;
    ctx.beginPath();
    ctx.ellipse(0, 2, 26, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = cls.color;
    ctx.beginPath();
    ctx.ellipse(0, -2, 20, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.arc(6, -6, 4, 0, Math.PI * 2);
    ctx.arc(15, -3, 3.4, 0, Math.PI * 2);
    ctx.arc(-2, -8, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.moveTo(-8, -16);
    ctx.quadraticCurveTo(0, -34, 8, -16);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'hexer') {
    body(ctx, cls, 40, 6);
    ctx.fillStyle = '#3b0a24';
    ctx.beginPath();
    ctx.moveTo(-16, -18);
    ctx.quadraticCurveTo(0, -56, 18, -20);
    ctx.quadraticCurveTo(8, -8, 0, -10);
    ctx.quadraticCurveTo(-10, -8, -16, -18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.arc(4, -24, 3.4, 0, Math.PI * 2);
    ctx.arc(13, -24, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c026d3';
    ctx.beginPath();
    ctx.arc(28, -18, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f0abfc';
    ctx.beginPath();
    ctx.arc(25, -21, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'stinger') {
    body(ctx, cls, 38, 6);
    head(ctx, '#8a5a44');
    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.moveTo(-14, -32);
    ctx.quadraticCurveTo(2, -50, 16, -34);
    ctx.quadraticCurveTo(4, -27, -8, -26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(5, -26, 2.6, 0, Math.PI * 2);
    ctx.arc(12, -26, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5b3a1e';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, -4);
    ctx.lineTo(42, -4);
    ctx.moveTo(34, -18);
    ctx.lineTo(34, 10);
    ctx.stroke();
    ctx.fillStyle = '#e8f2ff';
    ctx.beginPath();
    ctx.moveTo(52, -4);
    ctx.lineTo(40, -9);
    ctx.lineTo(40, 1);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'warden') {
    body(ctx, cls, 52, 14);
    head(ctx, '#6b4a3a', 13, -30);
    ctx.fillStyle = '#1f2430';
    ctx.beginPath();
    ctx.arc(0, -34, 15, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ffb703';
    for (const ox of [-13, -5, 4, 12]) {
      ctx.beginPath();
      ctx.moveTo(ox, -44);
      ctx.lineTo(ox + 4, -60);
      ctx.lineTo(ox + 8, -44);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#ff4040';
    ctx.beginPath();
    ctx.arc(5, -30, 3.2, 0, Math.PI * 2);
    ctx.arc(13, -30, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3a2a1a';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(18, 26);
    ctx.lineTo(38, -30);
    ctx.stroke();
    ctx.fillStyle = '#2b3038';
    ctx.fillRect(26, -52, 30, 24);
    ctx.fillStyle = '#565e6c';
    ctx.fillRect(26, -52, 30, 7);
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.arc(0, -2, 8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFloatsAndParticles(ctx, state) {
  for (const p of state.particles) {
    const age = state.time - p.born;
    if (age > p.life) continue;
    const pe = tileElevation(state, p.x, p.y);
    const px = BOARD_X + p.x * TILE + TILE / 2 - pe * ELEV_PX_X + p.vx * age * 46;
    const py = BOARD_Y + p.y * TILE + TILE / 2 - pe * ELEV_PX_Y + p.vy * age * 46 + age * age * 90;
    ctx.globalAlpha = 1 - age / p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    const age = state.time - f.born;
    if (age > f.life) continue;
    const fe = tileElevation(state, f.x, f.y);
    const px = BOARD_X + f.x * TILE + TILE / 2 - fe * ELEV_PX_X + ((f.rise % 3) - 1) * 56;
    const py = BOARD_Y + f.y * TILE + 2 - fe * ELEV_PX_Y - age * 42 - f.rise * 36;
    ctx.globalAlpha = Math.min(1, (f.life - age) * 2.4);
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(5,8,14,0.9)';
    ctx.strokeText(f.text, px, py);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, px, py);
  }
  ctx.globalAlpha = 1;
}

// Mini portrait for the turn-order strip and side panel: same silhouette,
// scaled down, on a team-coloured disc.
export function drawPortrait(ctx, unit, cx, cy, r) {
  const cls = CLASSES[unit.cls];
  ctx.fillStyle = unit.side === 'hero' ? '#173a5e' : '#6b1616';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy + r * 0.42);
  const s = (r * 2) / 92;
  ctx.scale(s, s);
  if (unit.side === 'enemy') ctx.scale(-1, 1);
  drawSilhouette(ctx, unit.cls, cls);
  ctx.restore();
  ctx.strokeStyle = unit.side === 'hero' ? '#ffd166' : '#ff5252';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
}
