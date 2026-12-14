// Painting the ground (v3): an extruded terrace diorama. Every tile's top
// face is raised by exactly its rule elevation (config.tileOffset) and
// the drop to lower neighbours is filled with strata cliff faces, so the
// board reads as stacked plateaus falling to a hazard basin — and the
// height you see is the height the damage rules use. The whole board
// sits on a thick earth slab. Terrain keeps its v2 texture and props
// (tufts, pines, foam, flame glow, ice cracks, chasm fog, basalt blocks)
// with grid lines weakened to a whisper. Enemy INTENT arrows are drawn
// on the ground under the units; the shove plan gets a fat amber arrow
// through every body in the chain, labelled CHAIN xN, with HIGH GROUND
// and DROP pills when height is part of the damage.

import {
  BOARD_X, BOARD_Y, COLS, ELEV_PX_X, ELEV_PX_Y, ROWS, TILE, VIEW_H, VIEW_W,
  tileCenter, tileElevation, tileTopLeft,
} from './config.js';
import { terrainAt } from './board.js';

// [top light, bottom shade] per terrain — one warm light source, top-left.
const GROUND = {
  '.': ['#47834c', '#2c5a36'],
  F: ['#2a5c3e', '#173d28'],
  H: ['#b08d55', '#7d5f36'],
  '~': ['#1d7fa3', '#0e4a66'],
  '*': ['#8f3a14', '#4a1a08'],
  I: ['#c4e9f6', '#7fb8d4'],
  O: ['#141b2a', '#04060c'],
  '#': ['#4d5566', '#2b303c'],
};

// Deterministic per-tile hash: props are stable between frames and shots.
function hash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function drawBoard(ctx, state, view) {
  const t = state.time;
  drawSlab(ctx);
  // Pass 1: top faces, raised by elevation, north row first.
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const code = terrainAt(state, x, y);
      const { px, py } = tileTopLeft(state, x, y);
      const elev = tileElevation(state, x, y);
      const [top, bottom] = GROUND[code];
      const grad = ctx.createLinearGradient(px, py, px + TILE * 0.4, py + TILE);
      grad.addColorStop(0, top);
      grad.addColorStop(1, bottom);
      ctx.fillStyle = grad;
      ctx.fillRect(px, py, TILE, TILE);
      // Elevation tint: terrace tops catch warm light, the basin cools.
      if (elev >= 2) {
        ctx.fillStyle = 'rgba(255,214,140,0.16)';
        ctx.fillRect(px, py, TILE, TILE);
      } else if (elev <= 0 && code !== 'O') {
        ctx.fillStyle = 'rgba(10,24,48,0.14)';
        ctx.fillRect(px, py, TILE, TILE);
      }
      if ((x + y) % 2) {
        ctx.fillStyle = 'rgba(255,244,200,0.045)';
        ctx.fillRect(px, py, TILE, TILE);
      }
      drawTerrain(ctx, code, px, py, x, y, t);
      // Lit rim on the top face so raised tiles separate from the basin.
      ctx.fillStyle = 'rgba(255,246,220,0.13)';
      ctx.fillRect(px, py, TILE, 2.5);
      ctx.strokeStyle = 'rgba(6,14,10,0.20)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 0.75, py + 0.75, TILE - 1.5, TILE - 1.5);
    }
  }
  // Pass 2: cliff faces where a tile stands above its south/east
  // neighbour — drawn over the lower tile's edge, as real depth would.
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      drawCliffs(ctx, state, x, y);
    }
  }
  drawScorches(ctx, state);
  drawIntents(ctx, state, view);
  drawRangeOverlays(ctx, state, view);
}

// The diorama slab: the whole battlefield is a thick slice of earth,
// strata on its south face, shadow pooling underneath.
function drawSlab(ctx) {
  const bx = BOARD_X;
  const by = BOARD_Y;
  const bw = COLS * TILE;
  const bh = ROWS * TILE;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.ellipse(bx + bw / 2 + 10, by + bh + 22, bw / 2 + 26, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  // East face.
  ctx.fillStyle = '#2e1d10';
  ctx.beginPath();
  ctx.moveTo(bx + bw, by + 6);
  ctx.lineTo(bx + bw + 12, by + 18);
  ctx.lineTo(bx + bw + 12, by + bh + 18);
  ctx.lineTo(bx + bw, by + bh);
  ctx.closePath();
  ctx.fill();
  // South face with strata bands.
  const grad = ctx.createLinearGradient(0, by + bh, 0, by + bh + 19);
  grad.addColorStop(0, '#7a5636');
  grad.addColorStop(0.45, '#54381f');
  grad.addColorStop(1, '#2e1d10');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(bx, by + bh);
  ctx.lineTo(bx + bw, by + bh);
  ctx.lineTo(bx + bw + 12, by + bh + 18);
  ctx.lineTo(bx + 12, by + bh + 18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,12,5,0.65)';
  ctx.lineWidth = 2;
  for (const k of [0.36, 0.68]) {
    ctx.beginPath();
    ctx.moveTo(bx + 12 * k, by + bh + 18 * k);
    ctx.lineTo(bx + bw + 12 * k, by + bh + 18 * k);
    ctx.stroke();
  }
  // Rock flecks in the strata.
  ctx.fillStyle = 'rgba(210,180,140,0.5)';
  for (let i = 0; i < 26; i++) {
    const fx = bx + 24 + hash(i, 31, 7) * (bw - 40);
    const fy = by + bh + 4 + hash(i, 37, 9) * 12;
    ctx.beginPath();
    ctx.ellipse(fx, fy, 5 + hash(i, 41, 3) * 7, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

const CLIFF = {
  I: ['#9fd4ec', '#5d93b5'],
  '~': ['#155e7d', '#0a3448'],
  O: ['#2a3247', '#10141f'],
  '*': ['#6e3418', '#38180a'],
};
function cliffColors(code) {
  return CLIFF[code] || ['#8a653c', '#4a3018'];
}

// South and east faces of one tile where it stands above its neighbour.
function drawCliffs(ctx, state, x, y) {
  const code = terrainAt(state, x, y);
  const elev = tileElevation(state, x, y);
  const { px, py } = tileTopLeft(state, x, y);
  const [light, dark] = cliffColors(code);
  const south = y + 1 < ROWS ? tileElevation(state, x, y + 1) : elev - 1;
  if (elev > south) {
    const d = elev - south;
    const dropY = d * ELEV_PX_Y;
    const dropX = d * ELEV_PX_X;
    // Soft shadow the cliff throws onto the lower tile.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(px + dropX, py + TILE + dropY, TILE, 7);
    const grad = ctx.createLinearGradient(0, py + TILE, 0, py + TILE + dropY);
    grad.addColorStop(0, light);
    grad.addColorStop(1, dark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(px, py + TILE);
    ctx.lineTo(px + TILE, py + TILE);
    ctx.lineTo(px + TILE + dropX, py + TILE + dropY);
    ctx.lineTo(px + dropX, py + TILE + dropY);
    ctx.closePath();
    ctx.fill();
    // Strata lines + a grass lip hanging over the edge.
    ctx.strokeStyle = 'rgba(24,14,6,0.55)';
    ctx.lineWidth = 1.8;
    for (let i = 1; i <= d; i++) {
      const ly = py + TILE + (dropY / (d + 0.5)) * i;
      ctx.beginPath();
      ctx.moveTo(px + dropX * (i / (d + 0.5)), ly);
      ctx.lineTo(px + TILE + dropX * (i / (d + 0.5)), ly);
      ctx.stroke();
    }
    if (code === '.' || code === 'F' || code === 'H') {
      ctx.fillStyle = code === 'H' ? '#c9a45c' : '#3f7d46';
      for (let i = 0; i < 7; i++) {
        const gx = px + 6 + hash(x, y, 120 + i) * (TILE - 12);
        ctx.beginPath();
        ctx.moveTo(gx, py + TILE);
        ctx.lineTo(gx + 4, py + TILE + 6 + hash(x, y, 130 + i) * 5);
        ctx.lineTo(gx + 8, py + TILE);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  const east = x + 1 < COLS ? tileElevation(state, x + 1, y) : elev - 1;
  if (elev > east) {
    const d = elev - east;
    const dropY = d * ELEV_PX_Y;
    const dropX = d * ELEV_PX_X;
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(px + TILE, py);
    ctx.lineTo(px + TILE + dropX, py + dropY);
    ctx.lineTo(px + TILE + dropX, py + TILE + dropY);
    ctx.lineTo(px + TILE, py + TILE);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(px + TILE + dropX, py + dropY, 6, TILE);
  }
}

// Enemy INTENT on the ground: dashed red arrows from each foe to the hero
// it will strike (or the tile it will advance to / ignite), under the
// units so bodies stay readable. The pill above each head (render-units)
// carries the exact damage.
export function drawIntents(ctx, state, view) {
  if (!view.intents) return;
  // Preview focus (v4, mirrors drawIntentPills): verb-only arrows hide
  // and non-chain strike arrows dim while a strike preview is up.
  const chainIds = view.preview
    ? new Set(view.preview.shove.segments.map((s) => s.unitId))
    : null;
  const centerOf = (tx, ty, lift = 26) => {
    const { px, py } = tileTopLeft(state, tx, ty);
    return { x: px + TILE / 2, y: py + TILE / 2 - lift };
  };
  for (const intent of view.intents) {
    if (chainIds && (intent.type === 'advance' || intent.type === 'hexfire')) continue;
    const foe = state.units.find((u) => u.id === intent.unitId && u.hp > 0);
    if (!foe) continue;
    const from = centerOf(foe.x, foe.y, 30);
    let to = null;
    let strong = false;
    if ((intent.type === 'strike' || intent.type === 'slam') && intent.targetId) {
      const target = state.units.find((u) => u.id === intent.targetId && u.hp > 0);
      if (target) { to = centerOf(target.x, target.y, 30); strong = true; }
    } else if (intent.moveTo
      && (intent.moveTo.x !== foe.x || intent.moveTo.y !== foe.y)) {
      to = centerOf(intent.moveTo.x, intent.moveTo.y, 6);
      strong = intent.type === 'hexfire';
    }
    if (!to) continue;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    if (len < 30) continue;
    const ux = dx / len;
    const uy = dy / len;
    const start = { x: from.x + ux * 34, y: from.y + uy * 34 };
    const end = { x: to.x - ux * 30, y: to.y - uy * 30 };
    ctx.save();
    if (chainIds && !chainIds.has(intent.unitId)) ctx.globalAlpha = 0.16;
    ctx.lineCap = 'round';
    ctx.setLineDash([9, 7]);
    for (const [color, width] of [
      ['rgba(30,4,4,0.75)', strong ? 7 : 5],
      [strong ? 'rgba(255,64,64,0.92)' : 'rgba(255,120,110,0.55)', strong ? 4 : 3],
    ]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    const angle = Math.atan2(uy, ux);
    const size = strong ? 15 : 11;
    ctx.fillStyle = strong ? '#ff4040' : 'rgba(255,120,110,0.7)';
    ctx.strokeStyle = 'rgba(30,4,4,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(end.x + Math.cos(angle) * size * 0.7, end.y + Math.sin(angle) * size * 0.7);
    ctx.lineTo(end.x + Math.cos(angle + 2.6) * size, end.y + Math.sin(angle + 2.6) * size);
    ctx.lineTo(end.x + Math.cos(angle - 2.6) * size, end.y + Math.sin(angle - 2.6) * size);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawTerrain(ctx, code, px, py, x, y, t) {
  const cx = px + TILE / 2;
  const cy = py + TILE / 2;
  const sway = Math.sin(t * 2 + x * 1.7 + y * 2.3) * 2;
  if (code === '.') drawGrass(ctx, px, py, x, y, sway);
  else if (code === 'F') drawPines(ctx, px, py, x, y, sway);
  else if (code === 'H') drawHighland(ctx, px, py, cx, cy);
  else if (code === '~') drawWater(ctx, px, py, cx, cy, x, y, t);
  else if (code === '*') drawFire(ctx, px, py, cx, cy, x, y, t, sway);
  else if (code === 'I') drawIce(ctx, px, py, cx, cy, x, y, t);
  else if (code === 'O') drawChasm(ctx, px, py, cx, cy, x, y, t);
  else if (code === '#') drawWall(ctx, px, py, cx, cy, x, y);
}

function drawGrass(ctx, px, py, x, y, sway) {
  // Warm dirt mottling kills the flat-green read.
  for (let i = 0; i < 3; i++) {
    const ox = 14 + hash(x, y, i) * 52;
    const oy = 14 + hash(x, y, i + 9) * 52;
    ctx.fillStyle = i === 0 ? 'rgba(120,96,48,0.20)' : 'rgba(20,60,28,0.25)';
    ctx.beginPath();
    ctx.ellipse(px + ox, py + oy, 13 + hash(x, y, i + 20) * 10, 7, hash(x, y, i) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Tuft clusters: three blades each, hash-placed.
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const bx = px + 12 + hash(x, y, 30 + i) * 56;
    const by = py + 24 + hash(x, y, 40 + i) * 48;
    ctx.strokeStyle = i % 2 ? 'rgba(150,230,140,0.38)' : 'rgba(90,180,95,0.42)';
    ctx.lineWidth = 3;
    for (const lean of [-5, 0, 5]) {
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + lean + sway, by - 9, bx + lean * 1.7 + sway * 1.6, by - 16);
      ctx.stroke();
    }
  }
  // Occasional flowers or a stone: the eye needs landmarks on empty tiles.
  const roll = hash(x, y, 77);
  if (roll < 0.38) {
    const colors = ['#ff9ec4', '#ffd23f', '#ff8a5c'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = colors[i];
      ctx.beginPath();
      ctx.arc(px + 16 + hash(x, y, 80 + i) * 48, py + 16 + hash(x, y, 90 + i) * 48, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (roll > 0.78) {
    const sx = px + 20 + hash(x, y, 95) * 40;
    const sy = py + 48 + hash(x, y, 96) * 20;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 4, 11, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8b95a3';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 10, 7, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#c3ccd8';
    ctx.beginPath();
    ctx.ellipse(sx - 3, sy - 3, 5, 3, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPines(ctx, px, py, x, y, sway) {
  drawGrass(ctx, px, py, x, y, sway);
  const trees = [[-20, 14, 34], [18, 16, 40], [-2, -8, 48]];
  for (const [ox, oy, s] of trees) {
    const tx = px + TILE / 2 + ox + (hash(x, y, ox) - 0.5) * 6;
    const ty = py + TILE / 2 + oy;
    // Ground shadow, then trunk, then three canopy tiers lit from the left.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(tx + 4, ty + s * 0.52, s * 0.55, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(tx - 3, ty + s * 0.28, 6, s * 0.26);
    for (let tier = 0; tier < 3; tier++) {
      const w = s * (0.62 - tier * 0.15);
      const topY = ty - s + tier * s * 0.34;
      const botY = topY + s * 0.52;
      ctx.fillStyle = tier === 2 ? '#2f7d4f' : '#1e5c38';
      ctx.beginPath();
      ctx.moveTo(tx + sway * 0.4, topY);
      ctx.lineTo(tx - w, botY);
      ctx.lineTo(tx + w, botY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(140,230,160,0.35)';
      ctx.beginPath();
      ctx.moveTo(tx + sway * 0.4, topY);
      ctx.lineTo(tx - w, botY);
      ctx.lineTo(tx - w * 0.25, botY);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawHighland(ctx, px, py, cx, cy) {
  // Plateau: grassy top, cliff face with strata along the bottom edge.
  ctx.fillStyle = 'rgba(90,64,34,0.9)';
  ctx.fillRect(px + 4, py + TILE - 20, TILE - 8, 16);
  ctx.strokeStyle = 'rgba(60,40,20,0.8)';
  ctx.lineWidth = 2;
  for (const oy of [-14, -8]) {
    ctx.beginPath();
    ctx.moveTo(px + 6, py + TILE + oy);
    ctx.lineTo(px + TILE - 6, py + TILE + oy + 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a6b42';
  ctx.beginPath();
  ctx.moveTo(px + 6, py + TILE - 18);
  ctx.lineTo(cx, py + 12);
  ctx.lineTo(px + TILE - 6, py + TILE - 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,233,168,0.35)';
  ctx.beginPath();
  ctx.moveTo(cx, py + 12);
  ctx.lineTo(px + 6, py + TILE - 18);
  ctx.lineTo(cx - 6, py + TILE - 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f4ecd8';
  ctx.beginPath();
  ctx.moveTo(cx - 14, py + 30);
  ctx.lineTo(cx, py + 12);
  ctx.lineTo(cx + 14, py + 30);
  ctx.lineTo(cx + 5, py + 24);
  ctx.lineTo(cx - 5, py + 28);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▲', cx, py + TILE - 24);
}

function drawWater(ctx, px, py, cx, cy, x, y, t) {
  // Dark bank inset, then moving highlight waves and sparkle.
  ctx.strokeStyle = 'rgba(6,40,56,0.65)';
  ctx.lineWidth = 5;
  ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
  ctx.lineCap = 'round';
  for (const [oy, alpha, width] of [[-20, 0.55, 4], [-2, 0.85, 5], [17, 0.5, 4]]) {
    ctx.strokeStyle = `rgba(190,240,255,${alpha})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const wx = px + 11 + i * 15;
      const wy = cy + oy + Math.sin(t * 3 + i * 1.4 + y * 2 + x) * 3;
      if (i === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const sx = px + 14 + hash(x, y, 50 + i) * 52;
    const sy = py + 14 + hash(x, y, 60 + i) * 52;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.4 + hash(x, y, i) * 9));
    ctx.fillStyle = `rgba(255,255,255,${tw})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Foam flecks along the top edge where water meets bank.
  ctx.fillStyle = 'rgba(230,250,255,0.7)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(px + 12 + i * 19 + hash(x, y, 70 + i) * 6, py + 8, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFire(ctx, px, py, cx, cy, x, y, t, sway) {
  // Charred cracks, a breathing glow, then layered flames.
  ctx.strokeStyle = 'rgba(20,6,2,0.8)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    const sx = px + 12 + hash(x, y, 10 + i) * 50;
    ctx.beginPath();
    ctx.moveTo(sx, py + TILE - 6);
    ctx.lineTo(sx + 8 - hash(x, y, i) * 16, py + TILE - 22);
    ctx.stroke();
  }
  const glow = ctx.createRadialGradient(cx, cy + 8, 4, cx, cy + 8, 52);
  const breathe = 0.34 + Math.sin(t * 6 + x * 2 + y) * 0.08;
  glow.addColorStop(0, `rgba(255,140,40,${breathe})`);
  glow.addColorStop(1, 'rgba(255,80,20,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - 14, py - 14, TILE + 28, TILE + 28);
  for (const [ox, s] of [[-21, 36], [1, 52], [22, 32]]) {
    const flicker = Math.sin(t * 9 + x * 3 + ox * 1.7) * 5;
    const base = py + TILE - 7;
    const layers = [
      ['#e85d04', 1, 0],
      ['#ff8c1a', 0.72, 4],
      ['#ffd23f', 0.46, 8],
      ['#fff3c4', 0.24, 12],
    ];
    for (const [color, k, lift] of layers) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx + ox - s * 0.42 * k, base);
      ctx.quadraticCurveTo(
        cx + ox - s * 0.52 * k, cy + 6,
        cx + ox + sway * k, base - s * k - flicker * k - lift,
      );
      ctx.quadraticCurveTo(cx + ox + s * 0.52 * k, cy + 6, cx + ox + s * 0.42 * k, base);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Rising embers inside the tile.
  for (let i = 0; i < 4; i++) {
    const phase = (t * 0.5 + hash(x, y, 33 + i)) % 1;
    ctx.fillStyle = `rgba(255,190,80,${0.9 - phase * 0.8})`;
    ctx.beginPath();
    ctx.arc(
      px + 16 + hash(x, y, 44 + i) * 48 + Math.sin(t * 3 + i * 2) * 3,
      py + TILE - 10 - phase * 58, 2.2, 0, Math.PI * 2,
    );
    ctx.fill();
  }
}

function drawIce(ctx, px, py, cx, cy, x, y, t) {
  // Diagonal shine band, branching cracks, frosted rim, sparkles.
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, TILE, TILE);
  ctx.clip();
  const shine = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
  shine.addColorStop(0.28, 'rgba(255,255,255,0)');
  shine.addColorStop(0.46, 'rgba(255,255,255,0.5)');
  shine.addColorStop(0.62, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.restore();
  ctx.strokeStyle = 'rgba(70,130,165,0.75)';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  const crack = (sx, sy, len, ang) => {
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    let cxp = sx;
    let cyp = sy;
    for (let i = 0; i < 3; i++) {
      cxp += Math.cos(ang + (hash(x, y, i + sx) - 0.5)) * len / 3;
      cyp += Math.sin(ang + (hash(x, y, i + sy) - 0.5)) * len / 3;
      ctx.lineTo(cxp, cyp);
    }
    ctx.stroke();
  };
  crack(px + 14, py + 16, 44, 0.7);
  crack(px + TILE - 12, py + TILE - 14, 40, -2.4);
  crack(cx, cy, 30, 2.8);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 4;
  ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
  for (let i = 0; i < 2; i++) {
    const sx = px + 18 + hash(x, y, 21 + i) * 44;
    const sy = py + 16 + hash(x, y, 25 + i) * 30;
    const tw = 0.5 + 0.5 * Math.sin(t * 3 + i * 2.4 + x);
    ctx.fillStyle = `rgba(255,255,255,${0.45 + tw * 0.55})`;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✦', sx, sy);
  }
}

function drawChasm(ctx, px, py, cx, cy, x, y, t) {
  // Rim rock ring, strata walls falling away, black depth, drifting fog.
  ctx.fillStyle = '#3d4353';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 3, 37, 29, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#59637a';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 37, 29, 0, Math.PI * 1.02, Math.PI * 1.98);
  ctx.lineTo(cx + 37, cy + 3);
  ctx.ellipse(cx, cy + 3, 37, 29, 0, 0, Math.PI, true);
  ctx.closePath();
  ctx.fill();
  const depth = ctx.createRadialGradient(cx, cy - 4, 4, cx, cy + 6, 34);
  depth.addColorStop(0, '#000000');
  depth.addColorStop(0.72, '#05080f');
  depth.addColorStop(1, '#1a2338');
  ctx.fillStyle = depth;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 3, 31, 23, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(110,128,160,0.55)';
  ctx.lineWidth = 2.5;
  for (const [rx, ry] of [[27, 19], [21, 14]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy + 3, rx, ry, 0, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
  // Rim cracks and a slow fog wisp over the mouth.
  ctx.strokeStyle = 'rgba(140,155,185,0.7)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px + 7, py + 13);
  ctx.lineTo(cx - 20, cy - 10);
  ctx.moveTo(px + TILE - 9, py + TILE - 11);
  ctx.lineTo(cx + 22, cy + 17);
  ctx.stroke();
  const fogX = Math.sin(t * 0.7 + x * 1.3 + y) * 7;
  ctx.fillStyle = 'rgba(180,200,230,0.13)';
  ctx.beginPath();
  ctx.ellipse(cx + fogX, cy - 6, 26, 8, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawWall(ctx, px, py, cx, cy, x, y) {
  // A 3D basalt block: lit top face, brick front, moss, cast shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx + 4, py + TILE - 7, 34, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  const bx = px + 7;
  const by = py + 18;
  const bw = TILE - 14;
  const bh = TILE - 26;
  ctx.fillStyle = '#31363f';
  ctx.fillRect(bx, by, bw, bh);
  // Brick courses with staggered joints.
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 2.5;
  for (let row = 1; row < 3; row++) {
    ctx.beginPath();
    ctx.moveTo(bx, by + (bh / 3) * row);
    ctx.lineTo(bx + bw, by + (bh / 3) * row);
    ctx.stroke();
  }
  for (let row = 0; row < 3; row++) {
    const joints = row % 2 ? [0.5] : [0.28, 0.72];
    for (const j of joints) {
      ctx.beginPath();
      ctx.moveTo(bx + bw * j, by + (bh / 3) * row);
      ctx.lineTo(bx + bw * j, by + (bh / 3) * (row + 1));
      ctx.stroke();
    }
  }
  // Top face in perspective, catching the warm light.
  ctx.fillStyle = '#6b7488';
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + 9, by - 11);
  ctx.lineTo(bx + bw + 9, by - 11);
  ctx.lineTo(bx + bw, by);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4a5163';
  ctx.beginPath();
  ctx.moveTo(bx + bw, by);
  ctx.lineTo(bx + bw + 9, by - 11);
  ctx.lineTo(bx + bw + 9, by + bh - 11);
  ctx.lineTo(bx + bw, by + bh);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,12,18,0.8)';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx, by, bw, bh);
  // Moss creeping up one corner.
  ctx.fillStyle = 'rgba(90,170,90,0.5)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(bx + 5 + hash(x, y, i) * 14, by + bh - 5 - hash(x, y, i + 8) * 16, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRangeOverlays(ctx, state, view) {
  const pulse = 0.5 + Math.sin(state.time * 4) * 0.12;
  if (view.moveTiles) {
    for (const tile of view.moveTiles) {
      const { px, py } = tileTopLeft(state, tile.x, tile.y);
      ctx.fillStyle = `rgba(56,150,255,${0.17 + pulse * 0.11})`;
      ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = 'rgba(150,210,255,0.8)';
      ctx.lineWidth = 3;
      ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
      ctx.fillStyle = 'rgba(220,240,255,0.95)';
      ctx.beginPath();
      ctx.arc(px + TILE / 2, py + TILE / 2, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (view.attackTiles) {
    for (const tile of view.attackTiles) {
      const { px, py } = tileTopLeft(state, tile.x, tile.y);
      ctx.fillStyle = 'rgba(255,64,64,0.15)';
      ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = `rgba(255,70,70,${pulse + 0.4})`;
      ctx.lineWidth = 5;
      ctx.strokeRect(px + 5, py + 5, TILE - 10, TILE - 10);
    }
  }
  if (view.abilityTiles) {
    for (const tile of view.abilityTiles) {
      const { px, py } = tileTopLeft(state, tile.x, tile.y);
      ctx.strokeStyle = 'rgba(255,190,60,0.95)';
      ctx.lineWidth = 5;
      ctx.setLineDash([10, 7]);
      ctx.strokeRect(px + 6, py + 6, TILE - 12, TILE - 12);
      ctx.setLineDash([]);
    }
  }
  if (view.hover) {
    const { px, py } = tileTopLeft(state, view.hover.x, view.hover.y);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
  }
  if (view.cursor) {
    const { px, py } = tileTopLeft(state, view.cursor.x, view.cursor.y);
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 4;
    const c = 18;
    ctx.beginPath();
    ctx.moveTo(px + 3, py + 3 + c); ctx.lineTo(px + 3, py + 3); ctx.lineTo(px + 3 + c, py + 3);
    ctx.moveTo(px + TILE - 3 - c, py + 3); ctx.lineTo(px + TILE - 3, py + 3); ctx.lineTo(px + TILE - 3, py + 3 + c);
    ctx.moveTo(px + TILE - 3, py + TILE - 3 - c); ctx.lineTo(px + TILE - 3, py + TILE - 3); ctx.lineTo(px + TILE - 3 - c, py + TILE - 3);
    ctx.moveTo(px + 3 + c, py + TILE - 3); ctx.lineTo(px + 3, py + TILE - 3); ctx.lineTo(px + 3, py + TILE - 3 - c);
    ctx.stroke();
  }
}

// The fat amber arrow of the shove plan, drawn over the units: it starts
// at the primary target, spears through every body the chain dominoes,
// and lands on the final tile. CHAIN xN rides the middle; the terrain
// payoff (FIRE +6 / CHASM +12) caps the end. The cover-frame read.
// Powder kegs: a fat barrel with iron bands, a red powder mark and a
// sparking fuse, ringed in warning red. When a preview would detonate
// one, its whole blast radius lights up so the promise is visible.
export function drawKegs(ctx, state, view) {
  const blastTiles = new Set();
  if (view.preview && view.preview.shove.kegEvents && !view.impactFrame) {
    for (const event of view.preview.shove.kegEvents) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          blastTiles.add(`${event.x + dx},${event.y + dy}`);
        }
      }
    }
  }
  for (const key of blastTiles) {
    const [x, y] = key.split(',').map(Number);
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
    const { px, py } = tileTopLeft(state, x, y);
    ctx.fillStyle = 'rgba(255,70,30,0.30)';
    ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = 'rgba(255,120,50,0.95)';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
  }
  for (const keg of state.kegs || []) {
    const { px: cx, py: cy } = tileCenter(keg.x, keg.y, state);
    const pulse = 1 + Math.sin(state.time * 5 + keg.id) * 0.05;
    // Warning ring and shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(cx + 4, cy + 30, 30, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,64,40,0.95)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 29, 33 * pulse, 11 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Barrel body: bulged staves, lit from the left.
    const grad = ctx.createLinearGradient(cx - 26, cy - 30, cx + 26, cy + 30);
    grad.addColorStop(0, '#a06a35');
    grad.addColorStop(0.55, '#7a4a21');
    grad.addColorStop(1, '#4a2c12');
    ctx.fillStyle = grad;
    ctx.strokeStyle = 'rgba(12,8,6,0.92)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy - 26);
    ctx.quadraticCurveTo(cx - 30, cy, cx - 20, cy + 28);
    ctx.lineTo(cx + 20, cy + 28);
    ctx.quadraticCurveTo(cx + 30, cy, cx + 20, cy - 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Stave seams.
    ctx.strokeStyle = 'rgba(40,22,8,0.65)';
    ctx.lineWidth = 2.5;
    for (const ox of [-13, -4, 5, 14]) {
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy - 24);
      ctx.quadraticCurveTo(cx + ox * 1.25, cy, cx + ox, cy + 26);
      ctx.stroke();
    }
    // Top face with a powder hole and sparking fuse.
    ctx.fillStyle = '#c08b4d';
    ctx.strokeStyle = 'rgba(12,8,6,0.92)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 26, 21, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2a1a0c';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 26, 7, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d8c9a8';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 27);
    ctx.quadraticCurveTo(cx + 8, cy - 40, cx + 15, cy - 38);
    ctx.stroke();
    const spark = 2.6 + Math.sin(state.time * 14 + keg.id * 3) * 1.3;
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(cx + 16, cy - 38, spark, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.arc(cx + 16, cy - 38, spark * 0.55, 0, Math.PI * 2);
    ctx.fill();
    // Iron bands and the red powder mark.
    ctx.fillStyle = '#2b3038';
    ctx.fillRect(cx - 26, cy - 14, 52, 7);
    ctx.fillRect(cx - 26, cy + 14, 52, 7);
    ctx.strokeStyle = '#ff4040';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 4);
    ctx.lineTo(cx + 10, cy + 10);
    ctx.moveTo(cx + 10, cy - 4);
    ctx.lineTo(cx - 10, cy + 10);
    ctx.stroke();
    // Label pill: KEG reads at 768px wide.
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const labelW = ctx.measureText('KEG').width + 18;
    ctx.fillStyle = '#b91c1c';
    ctx.strokeStyle = 'rgba(20,8,0,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(cx - labelW / 2, cy - 62, labelW, 22, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText('KEG', cx, cy - 46);
  }
}

// Scorch marks where kegs went off: charred crater, cracks, embers.
function drawScorches(ctx, state) {
  for (const scorch of state.scorches || []) {
    const { px: cx, py: cy } = tileCenter(scorch.x, scorch.y, state);
    const grad = ctx.createRadialGradient(cx, cy, 3, cx, cy, 40);
    grad.addColorStop(0, 'rgba(8,5,3,0.92)');
    grad.addColorStop(0.65, 'rgba(30,16,8,0.75)');
    grad.addColorStop(1, 'rgba(30,16,8,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 40, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,120,40,0.55)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (const [dx, dy] of [[-26, 8], [22, -10], [8, 20], [-14, -16]]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + 2);
      ctx.lineTo(cx + dx, cy + dy);
      ctx.stroke();
    }
    for (let i = 0; i < 5; i++) {
      const phase = (state.time * 0.6 + hash(scorch.x, scorch.y, i)) % 1;
      ctx.fillStyle = `rgba(255,170,70,${0.85 - phase * 0.7})`;
      ctx.beginPath();
      ctx.arc(cx - 16 + hash(scorch.x, scorch.y, i + 9) * 32,
        cy + 12 - phase * 40, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Explosion fireballs over the units: white core, orange ball, shock
// ring and debris spokes, expanding over just over a second.
export function drawEffects(ctx, state) {
  for (const boom of state.explosions || []) {
    const age = state.time - boom.born;
    if (age < 0 || age > boom.life) continue;
    const t = age / boom.life;
    const boomCenter = tileCenter(boom.x, boom.y, state);
    const cx = boomCenter.px;
    const cy = boomCenter.py - 14;
    const radius = 44 + t * 72;
    const alpha = 1 - t;
    // Shock ring.
    ctx.strokeStyle = `rgba(255,220,160,${alpha * 0.55})`;
    ctx.lineWidth = 11 * (1 - t) + 3;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,120,40,${alpha * 0.7})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.02, 0, Math.PI * 2);
    ctx.stroke();
    // Fireball.
    const ball = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius);
    ball.addColorStop(0, `rgba(255,255,240,${alpha})`);
    ball.addColorStop(0.25, `rgba(255,228,92,${alpha})`);
    ball.addColorStop(0.55, `rgba(255,140,26,${alpha * 0.97})`);
    ball.addColorStop(0.85, `rgba(230,70,10,${alpha * 0.8})`);
    ball.addColorStop(1, 'rgba(200,50,10,0)');
    ctx.fillStyle = ball;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    // Debris spokes.
    ctx.strokeStyle = `rgba(255,190,90,${alpha})`;
    ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2 + boom.x;
      const inner = radius * 0.55;
      const outer = radius * (1.05 + (i % 3) * 0.18);
      ctx.lineWidth = 5 - (i % 3);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
      ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
      ctx.stroke();
    }
  }
}


export function drawShoveArrow(ctx, state, view) {
  if (!view.preview || !view.previewTarget) return;
  const { shove } = view.preview;
  const segs = shove.segments;
  const moved = segs.some((s) => s.endX !== s.fromX || s.endY !== s.fromY);
  if (!moved && !shove.notes.length) return;
  const center = (tx, ty) => {
    const { px, py } = tileTopLeft(state, tx, ty);
    return { x: px + TILE / 2, y: py + TILE / 2 - 46 };
  };
  const points = segs.map((s) => center(s.fromX, s.fromY));
  const last = segs[segs.length - 1];
  points.push(center(last.endX, last.endY));
  const pulse = 0.88 + Math.sin(state.time * 5) * 0.12;

  // Landing rings under every body the chain moves.
  for (const seg of segs) {
    const top = tileTopLeft(state, seg.endX, seg.endY);
    const ex = top.px + TILE / 2;
    const ey = top.py + TILE / 2 + 32;
    ctx.strokeStyle = 'rgba(255,183,3,0.95)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 32, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Dark under-stroke so the arrow pops off any terrain.
  for (const [color, width] of [['rgba(40,16,0,0.9)', 19], ['#ffb703', 11]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
  }
  // Chevron at each domino joint, big head at the landing tile.
  const dir = shove.dir;
  const angle = Math.atan2(dir.dy, dir.dx);
  ctx.fillStyle = '#ffb703';
  ctx.strokeStyle = 'rgba(40,16,0,0.9)';
  ctx.lineWidth = 3;
  points.slice(1).forEach((p, i) => {
    const isLast = i === points.length - 2;
    const size = isLast ? 30 : 21;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(angle) * size * 0.8, p.y + Math.sin(angle) * size * 0.8);
    ctx.lineTo(p.x + Math.cos(angle + 2.5) * size, p.y + Math.sin(angle + 2.5) * size);
    ctx.lineTo(p.x + Math.cos(angle - 2.5) * size, p.y + Math.sin(angle - 2.5) * size);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });
  ctx.restore();

  // Labels: CHAIN xN mid-arrow, terrain payoff at the end, and the height
  // story — HIGH GROUND over the attacker, DROP where bodies fall.
  const payoff = shove.notes.find((n) => /FIRE|CHASM|CRUSH|ICE/.test(n));
  if (shove.chain >= 2) {
    const mid = points[Math.floor(points.length / 2)];
    drawPill(ctx, `⛓ CHAIN ×${shove.chain}`, mid.x - 18,
      mid.y - 92, '#ffb703', '#2a1500', 29);
  }
  if (view.preview.heightBonus > 0 && view.active) {
    const at = center(view.active.x, view.active.y);
    drawPill(ctx, `▲ HIGH GROUND +${view.preview.heightBonus}`, at.x, at.y - 126,
      'rgba(122,74,18,0.92)', '#ffe9a8', 17);
  }
  const end = points[points.length - 1];
  if (view.preview.dropDamage > 0) {
    drawPill(ctx, `▼ DROP +${view.preview.dropDamage}`, end.x, end.y - 76,
      'rgba(70,40,110,0.96)', '#e9d5ff', 22);
  }
  if (shove.kegCount) {
    const keg = shove.kegEvents[0];
    const kc = tileCenter(keg.x, keg.y, state);
    drawPill(ctx, `💥 KEG ×${shove.kegCount}`, kc.px, kc.py - (shove.chain >= 2 ? 134 : 92),
      'rgba(150,52,8,0.96)', '#ffe9a8', 24);
  }
  if (payoff) {
    const label = payoff
      .replace('INTO THE FIRE', 'FIRE')
      .replace('CHASM FALL', 'CHASM');
    drawPill(ctx, label, end.x, end.y - 40, 'rgba(140,24,0,0.95)', '#ffe9a8', 24);
  }
}

function drawPill(ctx, label, cx, cy, bg, fg, fontSize) {
  ctx.save();
  ctx.font = `900 ${fontSize}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  const w = ctx.measureText(label).width + 30;
  const lx = Math.max(BOARD_X + w / 2, Math.min(BOARD_X + COLS * TILE - w / 2, cx));
  const ly = Math.max(BOARD_Y + 24, cy);
  ctx.fillStyle = bg;
  ctx.strokeStyle = 'rgba(20,8,0,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(lx - w / 2, ly - fontSize * 0.85, w, fontSize * 1.45, 11);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.fillText(label, lx, ly + fontSize * 0.28);
  ctx.restore();
}

// Full-screen mood pass, drawn over board and units, under the HUD:
// warm glow over the battlefield, vignette at the edges, and embers
// drifting up through the frame. This is what makes a screenshot feel
// like a place instead of a diagram.
export function drawAtmosphere(ctx, state) {
  const t = state.time;
  const glow = ctx.createRadialGradient(
    BOARD_X + (COLS * TILE) / 2, BOARD_Y + (ROWS * TILE) / 2, 60,
    BOARD_X + (COLS * TILE) / 2, BOARD_Y + (ROWS * TILE) / 2, 560,
  );
  glow.addColorStop(0, 'rgba(255,150,60,0.10)');
  glow.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  for (let i = 0; i < 44; i++) {
    const speed = 0.014 + hash(i, 7, 1) * 0.02;
    const phase = (hash(i, 7, 2) + t * speed) % 1;
    const ex = BOARD_X + hash(i, 7, 3) * COLS * TILE + Math.sin(t * 1.4 + i * 1.7) * 14;
    const ey = BOARD_Y + ROWS * TILE - phase * (ROWS * TILE + 40);
    const alpha = Math.sin(phase * Math.PI) * (0.35 + hash(i, 7, 4) * 0.5);
    ctx.fillStyle = `rgba(255,${150 + Math.floor(hash(i, 7, 5) * 70)},60,${alpha})`;
    ctx.beginPath();
    ctx.arc(ex, ey, 1.6 + hash(i, 7, 6) * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const vignette = ctx.createRadialGradient(
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42,
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.98,
  );
  vignette.addColorStop(0, 'rgba(4,6,12,0)');
  vignette.addColorStop(1, 'rgba(4,6,12,0.46)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
