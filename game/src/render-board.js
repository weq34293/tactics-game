// Painting the ground: embergrass, pinewood, highland, fordwater, wildfire,
// black ice, chasm and basalt — each tile readable at thumbnail size by
// colour first and silhouette second. Move tiles glow blue, attack tiles
// glow red, and the shove destination gets a fat arrow so the plan reads
// before the click.

import { BOARD_X, BOARD_Y, COLS, ROWS, TILE, key } from './config.js';
import { terrainAt } from './board.js';

const GROUND = {
  '.': ['#2e5d3a', '#356b42'],
  F: ['#1d4630', '#235238'],
  H: ['#8a6b42', '#9a7a4c'],
  '~': ['#155e7a', '#1a6f8f'],
  '*': ['#7a2d10', '#8f3a14'],
  I: ['#9fd4e8', '#b5e2f2'],
  O: ['#05070d', '#0a0e18'],
  '#': ['#3a3f4a', '#454b58'],
};

export function drawBoard(ctx, state, view) {
  const t = state.time;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const code = terrainAt(state, x, y);
      const px = BOARD_X + x * TILE;
      const py = BOARD_Y + y * TILE;
      const [a, b] = GROUND[code];
      ctx.fillStyle = (x + y) % 2 ? a : b;
      ctx.fillRect(px, py, TILE, TILE);
      drawTerrainGlyph(ctx, code, px, py, x, y, t);
      ctx.strokeStyle = 'rgba(6,12,20,0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
    }
  }
  drawRangeOverlays(ctx, state, view);
  drawShoveArrow(ctx, state, view);
}

function drawTerrainGlyph(ctx, code, px, py, x, y, t) {
  const cx = px + TILE / 2;
  const cy = py + TILE / 2;
  const sway = Math.sin(t * 2 + x * 1.7 + y * 2.3) * 2;
  if (code === 'F') {
    for (const [ox, oy, s] of [[-18, 8, 30], [14, 10, 36], [0, -12, 40]]) {
      ctx.fillStyle = '#123524';
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - s);
      ctx.lineTo(cx + ox - s * 0.55, cy + oy + s * 0.5);
      ctx.lineTo(cx + ox + s * 0.55, cy + oy + s * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2f7d4f';
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - s);
      ctx.lineTo(cx + ox - s * 0.34, cy + oy + s * 0.12);
      ctx.lineTo(cx + ox + s * 0.34, cy + oy + s * 0.12);
      ctx.closePath();
      ctx.fill();
    }
  } else if (code === 'H') {
    ctx.fillStyle = '#6d5433';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + TILE - 10);
    ctx.lineTo(cx, py + 14);
    ctx.lineTo(px + TILE - 8, py + TILE - 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath();
    ctx.moveTo(cx - 13, py + 30);
    ctx.lineTo(cx, py + 14);
    ctx.lineTo(cx + 13, py + 30);
    ctx.lineTo(cx + 4, py + 24);
    ctx.lineTo(cx - 4, py + 28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▲', cx, py + TILE - 14);
  } else if (code === '~') {
    ctx.strokeStyle = 'rgba(190,240,255,0.85)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const oy of [-16, 2, 20]) {
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const wx = px + 12 + i * 14;
        const wy = cy + oy + Math.sin(t * 3 + i * 1.4 + y) * 3;
        if (i === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
    }
  } else if (code === '*') {
    for (const [ox, s] of [[-18, 30], [2, 42], [20, 26]]) {
      const flicker = Math.sin(t * 9 + x * 3 + ox) * 4;
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.moveTo(cx + ox - s * 0.42, py + TILE - 8);
      ctx.quadraticCurveTo(cx + ox - s * 0.5, cy, cx + ox + sway, py + TILE - 8 - s - flicker);
      ctx.quadraticCurveTo(cx + ox + s * 0.5, cy, cx + ox + s * 0.42, py + TILE - 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.moveTo(cx + ox - s * 0.2, py + TILE - 8);
      ctx.quadraticCurveTo(cx + ox, cy + 8, cx + ox + sway * 0.6, py + TILE - 14 - s * 0.55);
      ctx.quadraticCurveTo(cx + ox + s * 0.24, cy + 10, cx + ox + s * 0.2, py + TILE - 8);
      ctx.closePath();
      ctx.fill();
    }
  } else if (code === 'I') {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 14, py + 18);
    ctx.lineTo(cx - 4, cy - 2);
    ctx.lineTo(px + 22, py + TILE - 16);
    ctx.moveTo(cx + 6, cy - 12);
    ctx.lineTo(px + TILE - 16, py + TILE - 22);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✦', cx + 14, py + 30);
  } else if (code === 'O') {
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 32, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5b6b82';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 32, 24, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120,140,170,0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 14);
    ctx.lineTo(cx - 18, cy - 8);
    ctx.moveTo(px + TILE - 10, py + TILE - 12);
    ctx.lineTo(cx + 20, cy + 16);
    ctx.stroke();
  } else if (code === '#') {
    ctx.fillStyle = '#2b3038';
    ctx.fillRect(px + 8, py + 16, TILE - 16, TILE - 24);
    ctx.fillStyle = '#565e6c';
    ctx.fillRect(px + 8, py + 16, TILE - 16, 12);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, py + 16);
    ctx.lineTo(cx, py + TILE - 8);
    ctx.moveTo(px + 8, cy + 6);
    ctx.lineTo(px + TILE - 8, cy + 6);
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(190,255,170,0.35)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const ox of [-20, 0, 20]) {
      ctx.beginPath();
      ctx.moveTo(cx + ox, py + TILE - 14);
      ctx.quadraticCurveTo(cx + ox + sway, py + TILE - 30, cx + ox + sway * 1.6, py + TILE - 40);
      ctx.stroke();
    }
  }
}

function drawRangeOverlays(ctx, state, view) {
  const pulse = 0.5 + Math.sin(state.time * 4) * 0.12;
  if (view.moveTiles) {
    for (const tile of view.moveTiles) {
      const px = BOARD_X + tile.x * TILE;
      const py = BOARD_Y + tile.y * TILE;
      ctx.fillStyle = `rgba(56,150,255,${0.34 + pulse * 0.22})`;
      ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = 'rgba(140,205,255,0.85)';
      ctx.lineWidth = 3;
      ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
      ctx.fillStyle = 'rgba(210,235,255,0.95)';
      ctx.beginPath();
      ctx.arc(px + TILE / 2, py + TILE / 2, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (view.attackTiles) {
    for (const tile of view.attackTiles) {
      const px = BOARD_X + tile.x * TILE;
      const py = BOARD_Y + tile.y * TILE;
      ctx.strokeStyle = `rgba(255,64,64,${pulse + 0.35})`;
      ctx.lineWidth = 5;
      ctx.strokeRect(px + 5, py + 5, TILE - 10, TILE - 10);
      ctx.fillStyle = 'rgba(255,64,64,0.16)';
      ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
    }
  }
  if (view.abilityTiles) {
    for (const tile of view.abilityTiles) {
      const px = BOARD_X + tile.x * TILE;
      const py = BOARD_Y + tile.y * TILE;
      ctx.strokeStyle = 'rgba(255,190,60,0.95)';
      ctx.lineWidth = 5;
      ctx.setLineDash([10, 7]);
      ctx.strokeRect(px + 6, py + 6, TILE - 12, TILE - 12);
      ctx.setLineDash([]);
    }
  }
  if (view.hover) {
    const px = BOARD_X + view.hover.x * TILE;
    const py = BOARD_Y + view.hover.y * TILE;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
  }
  if (view.cursor) {
    const px = BOARD_X + view.cursor.x * TILE;
    const py = BOARD_Y + view.cursor.y * TILE;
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

// The fat amber arrow from the hovered target to where the shove lands —
// the single most important read on the cover frame.
function drawShoveArrow(ctx, state, view) {
  if (!view.preview || !view.previewTarget) return;
  const { shove } = view.preview;
  const from = view.previewTarget;
  if (shove.endX === from.x && shove.endY === from.y && !shove.notes.length) return;
  const x1 = BOARD_X + from.x * TILE + TILE / 2;
  const y1 = BOARD_Y + from.y * TILE + TILE / 2;
  const x2 = BOARD_X + shove.endX * TILE + TILE / 2;
  const y2 = BOARD_Y + shove.endY * TILE + TILE / 2;
  ctx.save();
  ctx.strokeStyle = '#ffb703';
  ctx.fillStyle = '#ffb703';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.moveTo(x1, y1 - 34);
  ctx.lineTo(x2, y2 - 34);
  ctx.stroke();
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath();
  ctx.moveTo(x2 + Math.cos(angle) * 22, y2 - 34 + Math.sin(angle) * 22);
  ctx.lineTo(x2 + Math.cos(angle + 2.55) * 24, y2 - 34 + Math.sin(angle + 2.55) * 24);
  ctx.lineTo(x2 + Math.cos(angle - 2.55) * 24, y2 - 34 + Math.sin(angle - 2.55) * 24);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (shove.notes.length) {
    ctx.save();
    ctx.font = '900 25px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = shove.notes[0]
      .replace('INTO THE FIRE', 'FIRE')
      .replace('CHASM FALL', 'CHASM')
      .replace('SOAKED: next hit +4', 'SOAKED +4');
    const w = ctx.measureText(label).width + 26;
    const lx = Math.max(BOARD_X + w / 2, Math.min(BOARD_X + COLS * TILE - w / 2, x2));
    const ly = Math.max(BOARD_Y + 22, y2 - 74);
    ctx.fillStyle = 'rgba(120,20,0,0.92)';
    ctx.beginPath();
    ctx.roundRect(lx - w / 2, ly - 21, w, 36, 10);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(label, lx, ly + 5);
    ctx.restore();
  }
}

export { key };
