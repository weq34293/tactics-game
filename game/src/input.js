// Mouse and keyboard, both first-class: click blue to move, red to strike,
// gold to use an ability; or drive the yellow cursor with arrows/WASD and
// Enter. Q arms the ability, E ends the turn, H opens help, M mutes.

import { VIEW_H, VIEW_W } from './config.js';

export function createInput(canvas, handlers) {
  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      px: ((event.clientX - rect.left) / rect.width) * VIEW_W,
      py: ((event.clientY - rect.top) / rect.height) * VIEW_H,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const { px, py } = toGameCoords(event);
    handlers.onHover(px, py);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const { px, py } = toGameCoords(event);
    handlers.onClick(px, py);
  });
  window.addEventListener('keydown', (event) => {
    const k = event.key.toLowerCase();
    const moves = {
      arrowup: [0, -1], w: [0, -1],
      arrowdown: [0, 1], s: [0, 1],
      arrowleft: [-1, 0], a: [-1, 0],
      arrowright: [1, 0], d: [1, 0],
    };
    if (moves[k]) {
      event.preventDefault();
      handlers.onCursorMove(moves[k][0], moves[k][1]);
    } else if (k === 'enter' || k === ' ') {
      event.preventDefault();
      handlers.onConfirm();
    } else if (k === 'q') handlers.onAbilityKey();
    else if (k === 'e') handlers.onEndTurnKey();
    else if (k === 'escape') handlers.onCancel();
    else if (k === 'h') handlers.onHelpKey();
    else if (k === 'm') handlers.onMuteKey();
    else if (k === 'r') handlers.onRestartKey();
    else if (k === 'tab') {
      event.preventDefault();
      handlers.onTabKey();
    }
  });
}

export function fitCanvas(canvas) {
  function resize() {
    const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
    canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
    canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
    canvas.style.position = 'fixed';
    canvas.style.left = `${Math.floor((window.innerWidth - VIEW_W * scale) / 2)}px`;
    canvas.style.top = `${Math.floor((window.innerHeight - VIEW_H * scale) / 2)}px`;
  }
  window.addEventListener('resize', resize);
  resize();
}
