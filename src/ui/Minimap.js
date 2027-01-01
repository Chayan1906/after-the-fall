import { ZONES } from '../config/constants.js';

export class Minimap {
  constructor(size = 152) {
    this.size = size;
    this.canvas = document.createElement('canvas');
    this.canvas.width = size;
    this.canvas.height = size;
    this.canvas.className = 'minimap-canvas';
    this.ctx = this.canvas.getContext('2d');
  }

  render(player, zombies, interactables, npcs, objectiveTarget, time) {
    const ctx = this.ctx;
    const s = this.size;
    const cx = s * 0.5;
    const cy = s * 0.5;
    const scale = 1.15; // px per meter

    ctx.clearRect(0, 0, s, s);

    // Circular radar mask
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
    ctx.clip();

    // Dark base
    ctx.fillStyle = 'rgba(12, 15, 18, 0.88)';
    ctx.fillRect(0, 0, s, s);

    const toMap = (wx, wz) => ({
      x: cx + (wx - player.pos.x) * scale,
      y: cy + (wz - player.pos.z) * scale
    });

    // Zones
    for (const z of ZONES) {
      const p0 = toMap(z.xMin, z.zMin);
      const p1 = toMap(z.xMax, z.zMax);
      ctx.fillStyle = z.color;
      ctx.globalAlpha = 0.36;
      ctx.fillRect(p0.x, p0.y, p1.x - p0.x, p1.y - p0.y);
      ctx.strokeStyle = 'rgba(200,210,200,0.18)';
      ctx.globalAlpha = 1;
      ctx.strokeRect(p0.x, p0.y, p1.x - p0.x, p1.y - p0.y);
    }

    // Roads
    ctx.fillStyle = 'rgba(72, 78, 84, 0.52)';
    const rNS = toMap(-8, -56);
    const rNS2 = toMap(8, 78);
    ctx.fillRect(rNS.x, rNS.y, rNS2.x - rNS.x, rNS2.y - rNS.y);
    const rEW = toMap(-62, 13);
    const rEW2 = toMap(62, 27);
    ctx.fillRect(rEW.x, rEW.y, rEW2.x - rEW.x, rEW2.y - rEW.y);
    const rWest = toMap(-47, -24);
    const rWest2 = toMap(-37, 62);
    ctx.fillRect(rWest.x, rWest.y, rWest2.x - rWest.x, rWest2.y - rWest.y);
    const rNorth = toMap(-28, -69);
    const rNorth2 = toMap(38, -59);
    ctx.fillRect(rNorth.x, rNorth.y, rNorth2.x - rNorth.x, rNorth2.y - rNorth.y);

    // Range rings
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, cx * 0.45, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, cx * 0.8, 0, Math.PI * 2); ctx.stroke();

    // Unlooted containers / pickups (amber)
    for (const it of interactables) {
      if (it.used || (it.type !== 'loot' && it.type !== 'weapon')) continue;
      const p = toMap(it.pos.x, it.pos.z);
      ctx.fillStyle = it.type === 'weapon' ? '#ffe07a' : '#d49a4a';
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }

    // NPCs (cyan)
    for (const n of npcs) {
      const p = toMap(n.pos.x, n.pos.z);
      ctx.fillStyle = '#5de0c8';
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.3, 0, Math.PI * 2); ctx.fill();
    }

    // Living zombies (red blips)
    for (const z of zombies) {
      if (!z.alive) continue;
      const p = toMap(z.pos.x, z.pos.z);
      ctx.fillStyle = z.isBoss ? '#ff3b7c' : z.state === 'chase' ? '#ff4a3a' : '#b83c32';
      const r = z.isBoss ? 4.2 : 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    }

    // Active objective beacon (clamped to radar edge if far away)
    if (objectiveTarget) {
      let p = toMap(objectiveTarget.x, objectiveTarget.z);
      const dx = p.x - cx;
      const dy = p.y - cy;
      const d = Math.hypot(dx, dy);
      const maxR = cx - 9;
      if (d > maxR) {
        p = { x: cx + (dx / d) * maxR, y: cy + (dy / d) * maxR };
      }
      const pulse = 5 + Math.sin(time * 5) * 2;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2); ctx.fill();
    }

    // Player direction arrow
    ctx.save();
    ctx.translate(cx, cy);
    // Forward vector is (-sin(camYaw), -cos(camYaw))
    ctx.rotate(-player.camYaw);
    ctx.fillStyle = '#eef5ed';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5);
    ctx.lineTo(0, 2);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();

    // Outer bezel
    ctx.strokeStyle = 'rgba(218, 200, 170, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, cx - 1.5, 0, Math.PI * 2);
    ctx.stroke();

    // Cardinal N label
    ctx.fillStyle = '#c84b31';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', cx, 13);
  }
}
