import './styles.css';
import { Game } from './engine/Game.js';

function showFatalError(message, detail = '') {
  const uiRoot = document.getElementById('ui-root') || document.body;
  uiRoot.innerHTML = `
    <div style="position:fixed;inset:0;background:#0a0c0e;color:#ece8df;display:flex;align-items:center;justify-content:center;padding:28px;font-family:system-ui,sans-serif;pointer-events:auto;z-index:99;">
      <div style="max-width:460px;background:#14181d;border:1px solid rgba(224,79,79,0.5);padding:24px;border-radius:6px;text-align:center;">
        <div style="color:#e04f4f;font-size:12px;letter-spacing:0.2em;font-weight:800;margin-bottom:8px;">GRAPHICS ERROR</div>
        <h2 style="margin-bottom:10px;">Unable to Start 3D Engine</h2>
        <p style="font-size:14px;color:#c2beb6;line-height:1.5;margin-bottom:14px;">${message}</p>
        ${detail ? `<pre style="font-size:11px;color:#999;white-space:pre-wrap;margin-bottom:16px;">${detail}</pre>` : ''}
        <button onclick="location.reload()" style="background:#c84b31;color:#fff;border:none;padding:10px 20px;border-radius:4px;font-weight:800;cursor:pointer;">RELOAD PAGE</button>
      </div>
    </div>
  `;
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

window.addEventListener('DOMContentLoaded', async () => {
  if (!hasWebGL()) {
    showFatalError('Your browser does not appear to have WebGL enabled. Please use a modern version of Chrome, Edge, Firefox, or Safari with hardware acceleration turned on.');
    return;
  }

  const canvas = document.getElementById('game-canvas');
  const uiRoot = document.getElementById('ui-root');

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    showFatalError('The 3D graphics context was lost. Please reload the page to resume your saved game.');
  });

  try {
    const game = new Game(canvas, uiRoot);
    window.__AFTER_THE_FALL__ = game;
    await game.init();
  } catch (err) {
    console.error('Failed to initialize After The Fall:', err);
    showFatalError('Something went wrong while loading the 3D scene.', err?.message || String(err));
  }
});
