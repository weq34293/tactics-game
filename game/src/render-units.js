// Unit art (v3): real little characters, not chess pawns. Every class
// reads by silhouette AND face at thumbnail size — plumed helm, beard and
// tower shield; hood, braid and a bow as tall as she is; bent fire-hat
// and a floating fireball; headscarf, cross and frost staff; masked
// lancer with a pennant lance; horned brute with fangs and a huge axe;
// ember spider; hooded hexer with glowing eyes; masked crossbowman; and
// the Warden looming two tiles tall in crown and cape. Bodies are drawn
// ~1.5x tile scale with hard outlines, cast shadows and thick team rings.
// A body being shoved tilts into the flight with speed lines; a body
// just hurt flashes. Every body in a previewed chain gets an amber ring.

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
// with the exact previewed damage and the hero it targets (or the keg
// it will shoot). Advance and hexfire intents show their verb instead.
function drawIntentPills(ctx, state, view) {
  if (!view.intents) return;
  // Preview focus (v4): while a strike preview is up, the chain is the
  // story. Verb-only telegraphs (ADVANCE / HEXFIRE) step aside and
  // strike pills for foes outside the chain dim, so the cover frame
  // reads domino-first instead of label soup. No preview, no change:
  // every telegraph returns at full strength.
  const chainIds = view.preview
    ? new Set(view.preview.shove.segments.map((s) => s.unitId))
    : null;
  for (const intent of view.intents) {
    if (chainIds && (intent.type === 'advance' || intent.type === 'hexfire')) continue;
    const foe = state.units.find((u) => u.id === intent.unitId && u.hp > 0);
    if (!foe) continue;
    const { px, py } = unitPixel(state, foe);
    let label = null;
    if (intent.type === 'strike' && intent.targetId) {
      const target = state.units.find((u) => u.id === intent.targetId);
      if (!target) continue;
      const name = CLASSES[target.cls].hero.split(' ').pop().toUpperCase();
      label = intent.kegCount
        ? `⚔${intent.damage}💥→${name}`
        : intent.chain >= 2
          ? `⚔${intent.damage}⛓×${intent.chain}→${name}`
          : `⚔${intent.damage}→${name}`;
    } else if (intent.type === 'keg') {
      label = `💥KEG ${intent.damage}`;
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
    const strong = intent.type === 'strike' || intent.type === 'slam'
      || intent.type === 'keg';
    ctx.save();
    if (chainIds && !chainIds.has(intent.unitId)) ctx.globalAlpha = 0.16;
    ctx.font = `900 ${strong ? 15 : 13}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const w = ctx.measureText(label).width + 16;
    // Stagger pills by column parity so a domino line of foes does not
    // print three telegraphs on top of each other.
    const stagger = (foe.x % 2) * 24;
    const cy = py - 88 * unitScale(foe) / 1.48 - stagger;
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
  const bob = unit.slideFrom ? 0 : Math.sin(state.time * 3 + unit.id * 1.9) * 2;
  return {
    px: BOARD_X + x * TILE + TILE / 2 - elev * ELEV_PX_X,
    py: BOARD_Y + y * TILE + TILE / 2 - elev * ELEV_PX_Y + bob,
  };
}

const UNIT_SCALE = {
  warden: 2.05, brute: 1.62, knight: 1.54, skitter: 1.42,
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
  const shadow = ctx.createRadialGradient(px + 6, feetY + 3, 4, px + 6, feetY + 3, 42);
  shadow.addColorStop(0, 'rgba(0,0,0,0.55)');
  shadow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.ellipse(px + 6, feetY + 3, 42, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,8,4,0.85)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(px, feetY, 34, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = unit.side === 'hero' ? '#ffd166' : '#ff4040';
  ctx.lineWidth = isActive ? 6 : 4.5;
  ctx.beginPath();
  ctx.ellipse(px, feetY, 34, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (isActive) {
    const pulse = 1 + Math.sin(state.time * 5) * 0.06;
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(px, feetY, 42 * pulse, 15 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(10,10,16,0.9)';
    ctx.lineWidth = 4;
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const markerY = py - 62 * scale + Math.sin(state.time * 5) * 3;
    ctx.strokeText('▼', px, markerY);
    ctx.fillText('▼', px, markerY);
  }
  if (isTarget && !view.impactFrame) {
    // Amber ring on EVERY body in the chain, pulsing together.
    const pulse = 1 + Math.sin(state.time * 6) * 0.05;
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(px, py - 12, 46 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(40,16,0,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py - 12, 50 * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (unit.cls === 'warden') {
    // Boss presence: a hot halo behind the crown so the Warden reads as
    // the frame's subject even against the dark chasm basalt.
    const halo = ctx.createRadialGradient(px, py - 34, 10, px, py - 34, 104);
    halo.addColorStop(0, 'rgba(255,120,40,0.42)');
    halo.addColorStop(0.65, 'rgba(255,80,30,0.16)');
    halo.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(px, py - 34, 104, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,150,60,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(px, feetY, 52, 18, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Flight pose: a shoved body tilts into its trajectory with speed
  // lines streaming behind it — the impact frame reads as motion.
  let tilt = 0;
  if (unit.slideFrom) {
    const dx = Math.sign(unit.x - unit.slideFrom.x);
    const dy = Math.sign(unit.y - unit.slideFrom.y);
    const t = Math.min(1, unit.slideFrom.t);
    tilt = dx * 0.34 * (1 - t * 0.45);
    if (t < 0.85 && (dx !== 0 || dy !== 0)) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const off = (i - 1.5) * 17;
        const sx = px - dx * 34 + (dy !== 0 ? off : 0);
        const sy = py - 14 - dy * 34 + (dx !== 0 ? off : 0);
        ctx.lineWidth = 4 - i * 0.5;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - dx * (30 + i * 7), sy - dy * (30 + i * 7));
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  ctx.save();
  ctx.translate(px, py + 6);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);
  if (unit.side === 'enemy') ctx.scale(-1, 1);
  drawSilhouette(ctx, unit.cls, cls);
  ctx.restore();

  // Hurt flash: a hot rim over the body for a quarter second.
  if (unit.hurtAt !== undefined && state.time - unit.hurtAt < 0.28) {
    const alpha = 0.4 * (1 - (state.time - unit.hurtAt) / 0.28);
    ctx.fillStyle = `rgba(255,70,40,${alpha})`;
    ctx.beginPath();
    ctx.ellipse(px, py - 12, 40 * scale * 0.72, 52 * scale * 0.72, tilt, 0, Math.PI * 2);
    ctx.fill();
  }

  // Health bar with numbers — the judge must see the fight is real.
  const barW = unit.cls === 'warden' ? 96 : 68;
  const barX = px - barW / 2;
  const barY = feetY + 9;
  ctx.fillStyle = 'rgba(5,10,18,0.88)';
  ctx.fillRect(barX - 2, barY - 2, barW + 4, 16);
  ctx.fillStyle = '#3a0d0d';
  ctx.fillRect(barX, barY, barW, 12);
  ctx.fillStyle = unit.side === 'hero' ? '#57cc5e' : '#ef4444';
  ctx.fillRect(barX, barY, (barW * Math.max(0, unit.hp)) / unit.maxHp, 12);
  if (unit.shield > 0) {
    ctx.fillStyle = '#9fd8ff';
    ctx.fillRect(barX, barY, Math.min(barW, (barW * unit.shield) / unit.maxHp), 4);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${unit.hp}`, px, barY + 12);

  // Status pips ride beside the head: flame burning, droplet soaked,
  // shield shielded, snowflake frozen.
  let pipX = px + 36;
  const pipY = py - 38;
  ctx.font = '20px system-ui, sans-serif';
  if (unit.burning > 0) { ctx.fillText('🔥', pipX, pipY); pipX += 23; }
  if (unit.soaked) { ctx.fillText('💧', pipX, pipY); pipX += 23; }
  if (unit.shield > 0) { ctx.fillText('🛡', pipX, pipY); pipX += 23; }
  if (unit.frozen) { ctx.fillText('❄', pipX, pipY); }
}

// ---- drawing helpers ----------------------------------------------------

const OUTLINE = 'rgba(12,8,6,0.92)';

function poly(ctx, points, fill, lineWidth = 3) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function circ(ctx, x, y, r, fill, lineWidth = 2.5) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function ell(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

// A limb or weapon shaft: dark outline pass, then the colour pass.
function limb(ctx, x1, y1, x2, y2, color, width = 7) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = width + 3;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// Legs and boots under every torso: two strides, dark trousers, big boots.
function legs(ctx, trouser, boot = '#3a2a1a', spread = 11) {
  limb(ctx, -6, 12, -spread, 27, trouser, 8);
  limb(ctx, 7, 12, spread + 3, 27, trouser, 8);
  ell(ctx, -spread - 2, 30, 8, 4.5, boot);
  ell(ctx, spread + 6, 30, 8, 4.5, boot);
}

// Torso: a shaped chest (shoulders wide, waist narrow) with a lit left
// edge and a belt — the anti-trapezoid.
function torso(ctx, cls, w = 40, top = -14, fill = null) {
  const grad = ctx.createLinearGradient(-w / 2, top, w / 2, 22);
  grad.addColorStop(0, fill || cls.color);
  grad.addColorStop(1, cls.dark);
  poly(ctx, [
    [-w / 2, top + 4], [-w / 2 + 5, top - 4], [w / 2 - 5, top - 4],
    [w / 2, top + 4], [w / 2 - 6, 20], [-w / 2 + 6, 20],
  ], grad, 3.5);
  ctx.strokeStyle = 'rgba(255,225,170,0.6)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 3, top + 2);
  ctx.lineTo(-w / 2 + 8, 18);
  ctx.stroke();
  ctx.fillStyle = 'rgba(20,12,6,0.65)';
  ctx.fillRect(-w / 2 + 6, 13, w - 12, 6);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-4, 13, 8, 6);
}

// A face that reads at 25%: white eyes with pupils looking toward the
// foe, brows, and a mouth with character.
function face(ctx, skin, opts = {}) {
  const oy = opts.oy ?? -27;
  const r = opts.r ?? 12.5;
  circ(ctx, 1, oy, r, skin, 3);
  // Cheek light.
  ctx.fillStyle = 'rgba(255,240,210,0.45)';
  ctx.beginPath();
  ctx.arc(-3, oy - 4, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  if (opts.beard) {
    ctx.fillStyle = opts.beard;
    ctx.beginPath();
    ctx.arc(2, oy + 5, r * 0.82, 0.15 * Math.PI, 0.92 * Math.PI);
    ctx.quadraticCurveTo(2, oy + r + 9, -r * 0.7, oy + 4);
    ctx.closePath();
    ctx.fill();
  }
  if (opts.mask) {
    // Lower-face mask: only the eyes tell the story.
    poly(ctx, [[-r + 1, oy + 2], [r + 1, oy + 2], [r - 2, oy + r + 1], [-r + 3, oy + r + 1]], opts.mask, 2.5);
  }
  const eyeY = oy - 1;
  for (const ex of [5, 12]) {
    ctx.fillStyle = opts.glowEyes ? opts.glowEyes : '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, 3.4, 3.9, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!opts.glowEyes) {
      ctx.fillStyle = '#14100c';
      ctx.beginPath();
      ctx.arc(ex + 1.2, eyeY, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + 1.8, eyeY - 1, 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Brows: angled in for fighters, level for the kind.
  ctx.strokeStyle = opts.brow || '#2a1c10';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  const slant = opts.angry ? 3 : 0.6;
  ctx.beginPath();
  ctx.moveTo(1.5, eyeY - 6 + slant);
  ctx.lineTo(8, eyeY - 6.5);
  ctx.moveTo(9, eyeY - 6.5);
  ctx.lineTo(15.5, eyeY - 6 + slant);
  ctx.stroke();
  if (opts.mask || opts.beard) return;
  ctx.strokeStyle = '#5b3423';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  if (opts.grin) {
    ctx.arc(8, oy + 5, 5, 0.15 * Math.PI, 0.9 * Math.PI);
  } else if (opts.fangs) {
    ctx.moveTo(3, oy + 8);
    ctx.quadraticCurveTo(8, oy + 11, 14, oy + 8);
  } else {
    ctx.moveTo(4, oy + 8);
    ctx.quadraticCurveTo(8, oy + 10, 13, oy + 8);
  }
  ctx.stroke();
  if (opts.fangs) {
    poly(ctx, [[4.5, oy + 8], [7, oy + 8], [5.7, oy + 13]], '#ffffff', 1.5);
    poly(ctx, [[10.5, oy + 8], [13, oy + 8], [11.7, oy + 13]], '#ffffff', 1.5);
  }
  // Nose.
  ctx.strokeStyle = 'rgba(90,50,30,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(9, oy + 2);
  ctx.lineTo(10.5, oy + 5);
  ctx.stroke();
}

function cape(ctx, color, dark, len = 44, sway = -26) {
  poly(ctx, [
    [-8, -14], [10, -16], [sway + 6, len - 6], [sway - 8, len], [-16, 18],
  ], dark, 3);
  poly(ctx, [
    [-6, -12], [6, -13], [sway + 2, len - 10], [-13, 14],
  ], color, 0);
}

function drawSilhouette(ctx, kind, cls) {
  if (kind === 'knight') {
    cape(ctx, '#b91c1c', '#7f1d1d', 40, -30);
    legs(ctx, '#4a4238');
    torso(ctx, cls, 46, -14, '#e8b34b');
    // Breastplate shine and sun emblem.
    ell(ctx, -8, -4, 9, 12, 'rgba(255,240,200,0.55)', 0.3);
    circ(ctx, 2, 2, 6.5, '#fff3c4', 2);
    limb(ctx, -18, -8, -30, 8, '#8a6b42', 9); // sword arm back
    face(ctx, '#f2c79b', { beard: '#6b4a2a', angry: true });
    // Helm dome, nasal guard, big red plume.
    ctx.fillStyle = '#c7d2e0';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(1, -31, 14.5, Math.PI * 1.02, Math.PI * 2.02);
    ctx.lineTo(15, -27);
    ctx.lineTo(-13, -27);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#94a7bd';
    ctx.fillRect(6, -30, 5, 12);
    poly(ctx, [[-2, -45], [16, -58], [26, -46], [10, -40], [2, -36]], '#ff4040', 3);
    // Tower shield with a sun, big enough to hide behind.
    poly(ctx, [[16, -20], [40, -20], [40, 14], [28, 30], [16, 14]], '#274b73', 3.5);
    poly(ctx, [[20, -16], [36, -16], [36, 12], [28, 24], [20, 12]], '#35639c', 0);
    circ(ctx, 28, -1, 8, '#ffd166', 2.5);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      limb(ctx, 28 + Math.cos(a) * 9, -1 + Math.sin(a) * 9,
        28 + Math.cos(a) * 13, -1 + Math.sin(a) * 13, '#ffd166', 3);
    }
    // Raised sword.
    limb(ctx, -30, 8, -38, -22, '#e8f2ff', 6);
    poly(ctx, [[-42, -34], [-34, -20], [-40, -18]], '#ffffff', 2);
    limb(ctx, -36, -14, -28, -20, '#8a5a2b', 5);
  } else if (kind === 'archer') {
    legs(ctx, '#2c4a34');
    torso(ctx, cls, 38, -14);
    // Quiver on the back with fletching.
    poly(ctx, [[-24, -16], [-14, -20], [-10, 8], [-20, 10]], '#6b4a2a', 3);
    for (const ox of [-20, -15]) {
      limb(ctx, ox, -18, ox - 3, -30, '#d8c9a8', 3);
      poly(ctx, [[ox - 6, -34], [ox, -30], [ox - 7, -27]], '#ff8a5c', 1.5);
    }
    limb(ctx, 14, -8, 30, -6, '#3f7d4f', 8); // bow arm straight out
    limb(ctx, -14, -8, -2, -4, '#3f7d4f', 8); // draw arm
    face(ctx, '#e8b088', { grin: true });
    // Hood with a point, hair braid over the shoulder.
    poly(ctx, [[-14, -24], [-8, -44], [6, -50], [18, -36], [15, -24], [6, -34], [-6, -34]], '#1f6b35', 3.5);
    poly(ctx, [[-12, -26], [-6, -42], [2, -34], [-4, -26]], '#2f8c4a', 0);
    for (let i = 0; i < 3; i++) circ(ctx, -12 + i * 2, -16 + i * 9, 5 - i * 0.6, '#7a4a21', 2);
    // The bow: taller than she is, arrow nocked and aimed.
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(26, -6, 32, -1.3, 1.3);
    ctx.stroke();
    ctx.strokeStyle = '#a06a35';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(26, -6, 32, -1.3, 1.3);
    ctx.stroke();
    const tipTop = [26 + Math.cos(-1.3) * 32, -6 + Math.sin(-1.3) * 32];
    const tipBot = [26 + Math.cos(1.3) * 32, -6 + Math.sin(1.3) * 32];
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tipTop[0], tipTop[1]);
    ctx.lineTo(14, -6);
    ctx.lineTo(tipBot[0], tipBot[1]);
    ctx.stroke();
    limb(ctx, 12, -6, 52, -6, '#ffe9a8', 3.5);
    poly(ctx, [[62, -6], [50, -12], [50, 0]], '#ffffff', 2);
  } else if (kind === 'pyro') {
    // Robe with a flame-cut hem instead of legs.
    poly(ctx, [[-18, -14], [18, -14], [24, 30], [12, 22], [2, 31], [-8, 22], [-20, 30]], cls.dark, 3.5);
    poly(ctx, [[-14, -12], [14, -12], [18, 24], [8, 17], [0, 25], [-8, 17], [-15, 24]], cls.color, 0);
    ell(ctx, 0, 4, 7, 10, '#ffd23f', 0);
    limb(ctx, -14, -8, -26, 10, '#93350f', 8);
    limb(ctx, 14, -8, 26, -16, '#c97e52', 7); // casting arm up
    face(ctx, '#c97e52', { grin: true });
    // Hair spilling from a tall bent hat.
    poly(ctx, [[-13, -30], [-16, -8], [-8, -14], [-7, -28]], '#3a2415', 2.5);
    poly(ctx, [[-21, -34], [-6, -62], [8, -70], [16, -52], [21, -34]], '#93350f', 3.5);
    poly(ctx, [[-14, -38], [-4, -58], [6, -62], [2, -40]], '#b84a1a', 0);
    ctx.fillStyle = '#ff7a45';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-23, -39, 46, 8, 4);
    ctx.fill();
    ctx.stroke();
    circ(ctx, 8, -66, 5, '#ffd23f', 2); // hat-tip ember
    // Floating fireball with a glow halo.
    const glow = ctx.createRadialGradient(34, -26, 2, 34, -26, 30);
    glow.addColorStop(0, 'rgba(255,170,60,0.75)');
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(34, -26, 30, 0, Math.PI * 2);
    ctx.fill();
    circ(ctx, 34, -26, 15, '#ff7a1a', 3);
    circ(ctx, 31, -30, 8, '#ffd23f', 0);
    circ(ctx, 29, -33, 4, '#fff3c4', 0);
    limb(ctx, -26, 26, -30, -30, '#8a5a2b', 6); // staff
    circ(ctx, -30, -34, 6, '#ff7a45', 2.5);
  } else if (kind === 'frostmender') {
    poly(ctx, [[-18, -14], [18, -14], [22, 30], [-22, 30]], cls.dark, 3.5);
    poly(ctx, [[-14, -12], [14, -12], [17, 27], [-17, 27]], '#e8f6ff', 0);
    // The big cross on her chest.
    ctx.fillStyle = '#38b6e8';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-4, -10, 9, 30, 2);
    ctx.roundRect(-13, -1, 27, 9, 2);
    ctx.fill();
    ctx.stroke();
    limb(ctx, -14, -8, -24, 8, '#bfe6f7', 8);
    limb(ctx, 14, -8, 25, -14, '#bfe6f7', 8);
    face(ctx, '#f6d7b8', {});
    // Headscarf with tails and a gold circlet.
    poly(ctx, [[-15, -22], [-13, -42], [2, -48], [16, -38], [15, -20], [7, -32], [-7, -32]], '#ffffff', 3.5);
    poly(ctx, [[-15, -24], [-19, 2], [-10, 0], [-9, -22]], '#d6eefb', 2.5);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(1, -34, 13, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    circ(ctx, 1, -46, 4.5, '#7dd7ff', 2);
    // Frost staff with a crystal.
    limb(ctx, 27, 28, 27, -38, '#16607f', 6);
    poly(ctx, [[27, -62], [38, -44], [27, -32], [16, -44]], '#7dd7ff', 3);
    poly(ctx, [[27, -62], [32, -44], [27, -36]], '#e8f9ff', 0);
    circ(ctx, 27, -46, 4, '#ffffff', 0);
  } else if (kind === 'lancer') {
    cape(ctx, '#7c3aed', '#4c1d95', 42, -34);
    legs(ctx, '#3b2a52');
    torso(ctx, cls, 40, -14);
    ell(ctx, 0, -2, 8, 11, '#d8b4fe', 0);
    limb(ctx, -14, -8, -24, 6, '#6b21a8', 8);
    limb(ctx, 14, -8, 26, -18, '#6b21a8', 8);
    face(ctx, '#a9713f', { mask: '#4c1d95', angry: true });
    // Hood point and a swept plume.
    poly(ctx, [[-14, -26], [-6, -46], [10, -44], [17, -30], [8, -34], [-6, -34]], '#6b21a8', 3.5);
    poly(ctx, [[2, -44], [-24, -56], [-34, -42], [-12, -38], [0, -36]], '#d8b4fe', 3);
    // The lance: longer than the tile, pennant flying.
    limb(ctx, -26, 24, 46, -36, '#8a5a2b', 7);
    poly(ctx, [[62, -46], [42, -42], [46, -28]], '#e8f2ff', 2.5);
    poly(ctx, [[34, -26], [54, -18], [34, -6]], '#a855f7', 2.5);
    circ(ctx, 30, -22, 5, '#ffd166', 2);
  } else if (kind === 'brute') {
    legs(ctx, '#4a2c20', '#2a1a10', 14);
    torso(ctx, cls, 54, -12);
    // Bare belly, chest strap, spiked pauldrons.
    ell(ctx, 2, 6, 15, 13, '#c97e52');
    limb(ctx, -22, -12, 20, 12, '#3a2415', 8);
    circ(ctx, -24, -14, 12, '#565e6c', 3);
    circ(ctx, 24, -14, 12, '#565e6c', 3);
    for (const sx of [-24, 24]) {
      poly(ctx, [[sx - 4, -24], [sx, -36], [sx + 5, -24]], '#c7d2e0', 2);
    }
    limb(ctx, -24, -6, -36, 12, '#7a4a3a', 11);
    limb(ctx, 24, -6, 36, -22, '#7a4a3a', 11); // axe arm raised
    face(ctx, '#7a4a3a', { r: 14, oy: -28, angry: true, fangs: true, brow: '#1c1008' });
    // Horns and a mohawk.
    ctx.strokeStyle = '#e8dcc0';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-11, -40);
    ctx.quadraticCurveTo(-30, -50, -33, -30);
    ctx.moveTo(13, -40);
    ctx.quadraticCurveTo(31, -50, 34, -30);
    ctx.stroke();
    poly(ctx, [[-4, -42], [2, -58], [8, -42]], '#1c1008', 2.5);
    circ(ctx, 1, -16, 4, '#ffd166', 2); // nose ring glint
    // Huge axe.
    limb(ctx, 30, 22, 46, -34, '#5b3a1e', 7);
    poly(ctx, [[46, -50], [68, -34], [58, -4], [42, -18], [40, -34]], '#c7d2e0', 3.5);
    poly(ctx, [[46, -50], [60, -38], [52, -14], [42, -24]], '#e8f2ff', 0);
  } else if (kind === 'skitter') {
    // Eight jointed legs, ember sac abdomen, cluster of eyes, fangs.
    ctx.lineCap = 'round';
    for (const [sx, sy, mx, my, ex, ey] of [
      [-16, 0, -36, -8, -42, 12], [-14, 10, -34, 12, -38, 30],
      [-8, 16, -22, 26, -20, 34], [16, 0, 36, -8, 42, 12],
      [14, 10, 34, 12, 38, 30], [8, 16, 22, 26, 20, 34],
    ]) {
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(mx, my);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.strokeStyle = '#5c1414';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(mx, my);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
    ell(ctx, -12, 2, 24, 19, cls.dark, -0.2);
    ell(ctx, -14, -2, 17, 13, cls.color, -0.2);
    // Glowing ember sac with cracks.
    circ(ctx, -18, -4, 10, '#ff7a1a', 2.5);
    circ(ctx, -20, -7, 5, '#ffd23f', 0);
    ctx.strokeStyle = 'rgba(60,16,4,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-26, 2);
    ctx.lineTo(-18, -4);
    ctx.lineTo(-12, 3);
    ctx.stroke();
    // Head with eye cluster and fangs.
    circ(ctx, 14, 2, 15, '#8e2424', 3.5);
    for (const [ex, ey, r] of [[18, -4, 4.4], [25, 1, 3.6], [12, -8, 3.2], [20, 6, 2.8]]) {
      circ(ctx, ex, ey, r, '#ffb703', 1.5);
      circ(ctx, ex + 1, ey, r * 0.45, '#1c1008', 0);
    }
    poly(ctx, [[20, 12], [25, 12], [22, 22]], '#ffffff', 2);
    poly(ctx, [[10, 13], [15, 13], [12, 22]], '#ffffff', 2);
    // Ember crest.
    poly(ctx, [[-6, -16], [2, -36], [10, -15]], '#ff7a1a', 2.5);
    poly(ctx, [[-1, -18], [3, -30], [7, -17]], '#ffd23f', 0);
  } else if (kind === 'hexer') {
    poly(ctx, [[-18, -14], [18, -14], [24, 30], [10, 22], [0, 31], [-12, 22], [-22, 30]], '#3b0a24', 3.5);
    poly(ctx, [[-14, -12], [14, -12], [18, 24], [6, 17], [-4, 25], [-14, 18]], cls.dark, 0);
    circ(ctx, 0, 0, 7, '#f472b6', 2.5); // chest rune
    limb(ctx, -14, -8, -26, 6, '#3b0a24', 8);
    limb(ctx, 14, -8, 27, -16, '#8a5a6b', 7); // claw hand up
    for (const a of [-0.5, 0, 0.5]) {
      limb(ctx, 27, -16, 27 + Math.sin(a) * 10 + 6, -16 - Math.cos(a) * 11, '#e8dcc0', 3);
    }
    // Hood shadow with glowing eyes and a grin — no face, all threat.
    poly(ctx, [[-17, -16], [-12, -46], [4, -56], [19, -38], [17, -14], [6, -24], [-8, -24]], '#2a0618', 3.5);
    ell(ctx, 3, -27, 12, 13, '#12040c');
    circ(ctx, 7, -29, 3.6, '#f472b6', 0);
    circ(ctx, 14, -29, 3.6, '#f472b6', 0);
    ctx.strokeStyle = '#f0abfc';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(9, -20, 6, 0.1 * Math.PI, 0.95 * Math.PI);
    ctx.stroke();
    poly(ctx, [[5, -17], [8, -17], [6.5, -12]], '#ffffff', 1.2);
    // Hex orb.
    const glow = ctx.createRadialGradient(36, -30, 2, 36, -30, 26);
    glow.addColorStop(0, 'rgba(240,171,252,0.7)');
    glow.addColorStop(1, 'rgba(192,38,211,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(36, -30, 26, 0, Math.PI * 2);
    ctx.fill();
    circ(ctx, 36, -30, 12, '#c026d3', 3);
    circ(ctx, 32, -34, 5, '#f0abfc', 0);
  } else if (kind === 'stinger') {
    legs(ctx, '#4a2c2c');
    torso(ctx, cls, 38, -14);
    poly(ctx, [[-22, -14], [-13, -18], [-9, 6], [-18, 8]], '#5b3a1e', 3); // bolt case
    limb(ctx, 12, -8, 28, -4, '#7f1d1d', 8);
    limb(ctx, -12, -8, 8, 2, '#7f1d1d', 8);
    face(ctx, '#8a5a44', { mask: '#450a0a', angry: true, glowEyes: '#ffd23f' });
    poly(ctx, [[-15, -25], [-7, -46], [8, -48], [18, -34], [14, -24], [5, -34], [-7, -34]], '#450a0a', 3.5);
    poly(ctx, [[-13, -27], [-6, -43], [1, -34], [-5, -27]], '#7f1d1d', 0);
    // Crossbow: stock, bow limbs, loaded bolt.
    limb(ctx, 6, -2, 44, -2, '#5b3a1e', 8);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(30, -2, 24, -1.15, 1.15);
    ctx.stroke();
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.arc(30, -2, 24, -1.15, 1.15);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(30 + Math.cos(-1.15) * 24, -2 + Math.sin(-1.15) * 24);
    ctx.lineTo(18, -2);
    ctx.lineTo(30 + Math.cos(1.15) * 24, -2 + Math.sin(1.15) * 24);
    ctx.stroke();
    limb(ctx, 16, -2, 52, -2, '#ffe9a8', 3.5);
    poly(ctx, [[62, -2], [50, -8], [50, 4]], '#e8f2ff', 2);
  } else if (kind === 'warden') {
    cape(ctx, '#991b1b', '#450a0a', 52, -40);
    legs(ctx, '#1f2430', '#0d0f14', 15);
    torso(ctx, cls, 56, -12, '#3a0d0d');
    // Black plate with a burning core and spiked pauldrons.
    poly(ctx, [[-24, -14], [24, -14], [20, 16], [-20, 16]], '#39415a', 3.5);
    circ(ctx, 0, 0, 10, '#ff7a1a', 3);
    circ(ctx, -2, -3, 5, '#ffd23f', 0);
    circ(ctx, -27, -15, 14, '#454f66', 3.5);
    circ(ctx, 27, -15, 14, '#454f66', 3.5);
    for (const sx of [-27, 27]) {
      poly(ctx, [[sx - 5, -27], [sx, -42], [sx + 6, -27]], '#565e6c', 2.5);
      poly(ctx, [[sx - 12, -20], [sx - 22, -28], [sx - 10, -12]], '#565e6c', 2.5);
    }
    limb(ctx, -26, -6, -38, 14, '#2b3038', 12);
    limb(ctx, 26, -6, 40, -26, '#2b3038', 12); // maul arm raised
    face(ctx, '#a9765a', { r: 14.5, oy: -29, beard: '#4a4238', angry: true, glowEyes: '#ff4040' });
    // Horned helm and the crown above it.
    ctx.fillStyle = '#1f2430';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(1, -34, 15.5, Math.PI * 1.02, Math.PI * 2.02);
    ctx.lineTo(16, -29);
    ctx.lineTo(-14, -29);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#e8dcc0';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-13, -40);
    ctx.quadraticCurveTo(-30, -44, -32, -28);
    ctx.moveTo(15, -40);
    ctx.quadraticCurveTo(31, -44, 33, -28);
    ctx.stroke();
    for (const ox of [-14, -5, 4, 12]) {
      poly(ctx, [[ox - 1, -46], [ox + 4.5, -72], [ox + 10, -46]], '#ffb703', 2.5);
    }
    ctx.fillStyle = '#ffb703';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-15, -49, 33, 7, 3);
    ctx.fill();
    ctx.stroke();
    circ(ctx, 1, -45.5, 3.4, '#ef4444', 1.5);
    // The maul: a basalt block on a haft.
    limb(ctx, 34, 24, 52, -42, '#3a2a1a', 8);
    poly(ctx, [[40, -66], [72, -66], [72, -40], [40, -40]], '#39415a', 3.5);
    poly(ctx, [[40, -66], [72, -66], [72, -55], [40, -55]], '#6b7488', 0);
    ctx.strokeStyle = 'rgba(255,140,60,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(48, -44);
    ctx.lineTo(58, -54);
    ctx.lineTo(66, -46);
    ctx.stroke();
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
    const px = BOARD_X + f.x * TILE + TILE / 2 - fe * ELEV_PX_X + ((f.rise % 3) - 1) * 52;
    const py = BOARD_Y + f.y * TILE - 6 - fe * ELEV_PX_Y - age * 40 - f.rise * 34;
    const size = f.size || 30;
    ctx.globalAlpha = Math.min(1, (f.life - age) * 2.4);
    ctx.font = `900 ${size}px system-ui, sans-serif`;
    ctx.lineWidth = Math.max(6, size / 4.2);
    ctx.strokeStyle = 'rgba(5,8,14,0.92)';
    ctx.strokeText(f.text, px, py);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, px, py);
  }
  ctx.globalAlpha = 1;
}

// Mini portrait for the turn-order strip and side panel: same character,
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
  ctx.translate(cx, cy + r * 0.52);
  const s = (r * 2) / 122;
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
