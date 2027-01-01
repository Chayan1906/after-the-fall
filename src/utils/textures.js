import * as THREE from 'three';
import { seededRandom } from './math.js';

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function finalizeTexture(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 4;
  return tex;
}

function addNoise(ctx, w, h, rand, amount, bias = 0) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * amount + bias;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

export class TextureLibrary {
  constructor() {
    this.cache = new Map();
  }

  get(name, repeatX = 1, repeatY = 1) {
    const key = `${name}:${repeatX}:${repeatY}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const baseKey = `base:${name}`;
    let base = this.cache.get(baseKey);
    if (!base) {
      base = this._build(name);
      this.cache.set(baseKey, base);
    }

    if (repeatX === 1 && repeatY === 1) {
      this.cache.set(key, base);
      return base;
    }

    const cloned = base.clone();
    cloned.needsUpdate = true;
    cloned.wrapS = THREE.RepeatWrapping;
    cloned.wrapT = THREE.RepeatWrapping;
    cloned.repeat.set(repeatX, repeatY);
    this.cache.set(key, cloned);
    return cloned;
  }

  _build(name) {
    switch (name) {
      case 'asphalt': return this._asphalt();
      case 'concrete': return this._concrete();
      case 'concreteDark': return this._concreteDark();
      case 'hospitalTile': return this._hospitalTile();
      case 'hospitalWall': return this._hospitalWall();
      case 'brick': return this._brick();
      case 'brickDark': return this._brickDark();
      case 'rustMetal': return this._rustMetal();
      case 'corrugated': return this._corrugated();
      case 'labFloor': return this._labFloor();
      case 'labWall': return this._labWall();
      case 'grass': return this._grass();
      case 'wood': return this._wood();
      case 'sandbag': return this._sandbag();
      case 'hazard': return this._hazard();
      case 'roadStripe': return this._roadStripe();
      case 'helipad': return this._helipad();
      case 'windowFacade': return this._windowFacade();
      case 'blood': return this._blood();
      case 'tunnelWall': return this._tunnelWall();
      default: return this._concrete();
    }
  }

  _asphalt() {
    const rand = seededRandom(101);
    const c = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#25272a';
    ctx.fillRect(0, 0, 512, 512);
    addNoise(ctx, 512, 512, rand, 28);

    // Subtle aggregate & grime patches
    for (let i = 0; i < 45; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(18,19,21,0.28)' : 'rgba(65,68,62,0.16)';
      ctx.beginPath();
      ctx.arc(rand() * 512, rand() * 512, 12 + rand() * 44, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cracks
    ctx.strokeStyle = 'rgba(10,11,13,0.75)';
    for (let i = 0; i < 14; i++) {
      let x = rand() * 512;
      let y = rand() * 512;
      ctx.lineWidth = 1 + rand() * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 7; s++) {
        x += (rand() - 0.5) * 48;
        y += (rand() - 0.5) * 48;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    return finalizeTexture(c);
  }

  _roadStripe() {
    const rand = seededRandom(102);
    const c = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#232629';
    ctx.fillRect(0, 0, 512, 512);
    addNoise(ctx, 512, 512, rand, 26);

    ctx.fillStyle = 'rgba(176,144,68,0.52)';
    for (let y = 20; y < 512; y += 128) {
      ctx.fillRect(248, y, 16, 74);
    }
    ctx.fillStyle = 'rgba(170,170,165,0.25)';
    ctx.fillRect(28, 0, 8, 512);
    ctx.fillRect(476, 0, 8, 512);
    // Wear over stripes
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = 'rgba(30,32,35,0.35)';
      ctx.fillRect(rand() * 512, rand() * 512, 6 + rand() * 22, 4 + rand() * 14);
    }
    return finalizeTexture(c);
  }

  _concrete() {
    const rand = seededRandom(201);
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5c5e5d';
    ctx.fillRect(0, 0, 256, 256);
    addNoise(ctx, 256, 256, rand, 24);

    // Panel joints
    ctx.strokeStyle = 'rgba(28,30,30,0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, 252, 252);
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(256, 128);
    ctx.stroke();

    // Water stains
    for (let i = 0; i < 20; i++) {
      const grad = ctx.createLinearGradient(0, 0, 0, 90);
      const x = rand() * 256;
      grad.addColorStop(0, 'rgba(35,38,32,0.38)');
      grad.addColorStop(1, 'rgba(35,38,32,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, rand() * 40, 8 + rand() * 20, 70 + rand() * 110);
    }
    // Moss streaks near bottom
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = 'rgba(54,72,44,0.22)';
      ctx.beginPath();
      ctx.arc(rand() * 256, 215 + rand() * 42, 10 + rand() * 26, 0, Math.PI * 2);
      ctx.fill();
    }
    return finalizeTexture(c);
  }

  _concreteDark() {
    const rand = seededRandom(205);
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#383b3e';
    ctx.fillRect(0, 0, 256, 256);
    addNoise(ctx, 256, 256, rand, 24);
    ctx.strokeStyle = 'rgba(15,16,18,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, 128, 128);
    ctx.strokeRect(128, 128, 128, 128);
    for (let i = 0; i < 22; i++) {
      ctx.fillStyle = 'rgba(18,20,22,0.28)';
      ctx.beginPath();
      ctx.arc(rand() * 256, rand() * 256, 8 + rand() * 30, 0, Math.PI * 2);
      ctx.fill();
    }
    return finalizeTexture(c);
  }

  _hospitalTile() {
    const rand = seededRandom(301);
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#53605d';
    ctx.fillRect(0, 0, 256, 256);

    const tile = 64;
    for (let y = 0; y < 256; y += tile) {
      for (let x = 0; x < 256; x += tile) {
        const alt = ((x + y) / tile) % 2 === 0;
        const jitter = Math.floor((rand() - 0.5) * 10);
        ctx.fillStyle = alt
          ? `rgb(${102 + jitter}, ${118 + jitter}, ${114 + jitter})`
          : `rgb(${88 + jitter}, ${102 + jitter}, ${99 + jitter})`;
        ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      }
    }
    addNoise(ctx, 256, 256, rand, 14);
    // Soft radial grime & subtle wear (no harsh circles!)
    for (let i = 0; i < 12; i++) {
      const gx = rand() * 256;
      const gy = rand() * 256;
      const r = 24 + rand() * 44;
      const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, r);
      grad.addColorStop(0, i < 2 ? 'rgba(78, 28, 24, 0.22)' : 'rgba(26, 30, 28, 0.16)');
      grad.addColorStop(1, 'rgba(26, 30, 28, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
    }
    return finalizeTexture(c);
  }

  _hospitalWall() {
    const rand = seededRandom(302);
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    const upperGrad = ctx.createLinearGradient(0, 0, 0, 150);
    upperGrad.addColorStop(0, '#6e7875');
    upperGrad.addColorStop(1, '#848e8a');
    ctx.fillStyle = upperGrad;
    ctx.fillRect(0, 0, 256, 150);

    const lowerGrad = ctx.createLinearGradient(0, 150, 0, 256);
    lowerGrad.addColorStop(0, '#425e5b');
    lowerGrad.addColorStop(1, '#2b3e3d');
    ctx.fillStyle = lowerGrad;
    ctx.fillRect(0, 150, 256, 106);

    ctx.fillStyle = '#263332';
    ctx.fillRect(0, 146, 256, 7);
    ctx.fillRect(0, 242, 256, 14);
    addNoise(ctx, 256, 256, rand, 12);
    // Soft vertical aging gradients instead of blocky rectangles
    for (let i = 0; i < 8; i++) {
      const x = rand() * 256;
      const w = 18 + rand() * 34;
      const grad = ctx.createLinearGradient(0, 0, 0, 130);
      grad.addColorStop(0, 'rgba(22, 26, 24, 0.22)');
      grad.addColorStop(1, 'rgba(22, 26, 24, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, w, 90 + rand() * 55);
    }
    return finalizeTexture(c);
  }

  _brick() {
    const rand = seededRandom(401);
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2d2826';
    ctx.fillRect(0, 0, 256, 256);
    const bh = 32;
    const bw = 64;
    for (let row = 0; row < 8; row++) {
      const offset = (row % 2) * 32;
      for (let col = -1; col < 5; col++) {
        const shade = Math.floor(rand() * 28);
        ctx.fillStyle = `rgb(${102 + shade}, ${54 + Math.floor(shade * 0.6)}, ${44 + Math.floor(shade * 0.5)})`;
        ctx.fillRect(col * bw + offset + 2, row * bh + 2, bw - 4, bh - 4);
      }
    }
    addNoise(ctx, 256, 256, rand, 20);
    for (let i = 0; i < 15; i++) {
      ctx.fillStyle = 'rgba(42,60,36,0.25)';
      ctx.beginPath();
      ctx.arc(rand() * 256, rand() * 256, 10 + rand() * 26, 0, Math.PI * 2);
      ctx.fill();
    }
    return finalizeTexture(c);
  }

  _brickDark() {
    const rand = seededRandom(402);
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1f1e20';
    ctx.fillRect(0, 0, 256, 256);
    const bh = 32;
    const bw = 64;
    for (let row = 0; row < 8; row++) {
      const offset = (row % 2) * 32;
      for (let col = -1; col < 5; col++) {
        const shade = Math.floor(rand() * 20);
        ctx.fillStyle = `rgb(${64 + shade}, ${56 + shade}, ${52 + shade})`;
        ctx.fillRect(col * bw + offset + 2, row * bh + 2, bw - 4, bh - 4);
      }
    }
    addNoise(ctx, 256, 256, rand, 18);
    return finalizeTexture(c);
  }

  _rustMetal() {
    const rand = seededRandom(501);
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#474c52';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = rand() > 0.35 ? 'rgba(116,58,32,0.42)' : 'rgba(72,38,24,0.35)';
      ctx.beginPath();
      ctx.arc(rand() * 256, rand() * 256, 10 + rand() * 34, 0, Math.PI * 2);
      ctx.fill();
    }
    // Rivets
    ctx.fillStyle = '#25282c';
    for (let x = 16; x < 256; x += 48) {
      ctx.beginPath(); ctx.arc(x, 14, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x, 242, 3, 0, Math.PI * 2); ctx.fill();
    }
    addNoise(ctx, 256, 256, rand, 20);
    return finalizeTexture(c);
  }

  _corrugated() {
    const rand = seededRandom(502);
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    for (let x = 0; x < 256; x += 16) {
      const grad = ctx.createLinearGradient(x, 0, x + 16, 0);
      grad.addColorStop(0, '#2c3035');
      grad.addColorStop(0.5, '#596066');
      grad.addColorStop(1, '#26292d');
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, 16, 256);
    }
    for (let i = 0; i < 20; i++) {
      ctx.fillStyle = 'rgba(118,54,28,0.32)';
      ctx.fillRect(rand() * 256, rand() * 256, 8 + rand() * 30, 16 + rand() * 70);
    }
    addNoise(ctx, 256, 256, rand, 16);
    return finalizeTexture(c);
  }

  _labFloor() {
    const rand = seededRandom(601);
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6c7782';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#333b44';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 256; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(72,148,168,0.14)';
    ctx.fillRect(0, 120, 256, 16);
    addNoise(ctx, 256, 256, rand, 14);
    return finalizeTexture(c);
  }

  _labWall() {
    const rand = seededRandom(602);
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#8b97a2';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#2d353e';
    ctx.fillRect(0, 188, 256, 68);
    ctx.fillStyle = '#3aa0b8';
    ctx.fillRect(0, 178, 256, 10);
    ctx.strokeStyle = '#39434d';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, 128, 256);
    ctx.strokeRect(128, 0, 128, 256);
    addNoise(ctx, 256, 256, rand, 12);
    return finalizeTexture(c);
  }

  _grass() {
    const rand = seededRandom(701);
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2e3824';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(64,78,42,0.45)' : 'rgba(52,44,30,0.4)';
      ctx.beginPath();
      ctx.arc(rand() * 256, rand() * 256, 6 + rand() * 22, 0, Math.PI * 2);
      ctx.fill();
    }
    addNoise(ctx, 256, 256, rand, 24);
    return finalizeTexture(c);
  }

  _wood() {
    const rand = seededRandom(801);
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5c432c';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      const shade = Math.floor((rand() - 0.5) * 20);
      ctx.fillStyle = `rgb(${92 + shade}, ${66 + shade}, ${44 + Math.floor(shade * 0.7)})`;
      ctx.fillRect(0, y + 1, 256, 30);
      ctx.strokeStyle = 'rgba(35,24,14,0.4)';
      for (let g = 0; g < 6; g++) {
        ctx.beginPath();
        ctx.moveTo(0, y + rand() * 30);
        ctx.lineTo(256, y + rand() * 30);
        ctx.stroke();
      }
    }
    addNoise(ctx, 256, 256, rand, 16);
    return finalizeTexture(c);
  }

  _sandbag() {
    const rand = seededRandom(802);
    const c = makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#73654e';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(60,52,38,0.45)';
    for (let i = 0; i < 128; i += 6) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
    }
    addNoise(ctx, 128, 128, rand, 22);
    return finalizeTexture(c);
  }

  _hazard() {
    const rand = seededRandom(803);
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c4962c';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#1f2124';
    for (let i = -256; i < 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 32, 0);
      ctx.lineTo(i - 96, 256);
      ctx.lineTo(i - 128, 256);
      ctx.closePath();
      ctx.fill();
    }
    addNoise(ctx, 256, 256, rand, 22);
    return finalizeTexture(c);
  }

  _helipad() {
    const rand = seededRandom(804);
    const c = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2e3236';
    ctx.fillRect(0, 0, 512, 512);
    addNoise(ctx, 512, 512, rand, 24);
    ctx.strokeStyle = '#c9a646';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(256, 256, 185, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#d4c9a8';
    ctx.fillRect(170, 145, 36, 222);
    ctx.fillRect(306, 145, 36, 222);
    ctx.fillRect(170, 238, 172, 36);
    return finalizeTexture(c);
  }

  _windowFacade() {
    const rand = seededRandom(805);
    const c = makeCanvas(256, 512);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#404244';
    ctx.fillRect(0, 0, 256, 512);
    addNoise(ctx, 256, 512, rand, 22);

    for (let y = 24; y < 480; y += 72) {
      for (let x = 20; x < 236; x += 56) {
        const lit = rand() < 0.08;
        const broken = rand() < 0.42;
        ctx.fillStyle = lit ? '#b88c4a' : broken ? '#0d1012' : '#1b262c';
        ctx.fillRect(x, y, 38, 48);
        ctx.strokeStyle = '#292b2e';
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, 38, 48);
        if (broken) {
          ctx.fillStyle = '#2f3d44';
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 14, y);
          ctx.lineTo(x + 4, y + 18);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
    return finalizeTexture(c);
  }

  _tunnelWall() {
    const rand = seededRandom(806);
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#323538';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = y > 160 ? '#272a2c' : '#3a3e42';
      ctx.fillRect(0, y + 1, 256, 30);
    }
    for (let x = 0; x < 256; x += 64) {
      ctx.fillStyle = 'rgba(18,20,22,0.5)';
      ctx.fillRect(x, 0, 3, 256);
    }
    for (let i = 0; i < 20; i++) {
      ctx.fillStyle = 'rgba(62,48,28,0.28)';
      ctx.fillRect(rand() * 256, rand() * 80, 6 + rand() * 14, 70 + rand() * 130);
    }
    addNoise(ctx, 256, 256, rand, 20);
    return finalizeTexture(c);
  }

  _blood() {
    const rand = seededRandom(901);
    const c = makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    for (let i = 0; i < 14; i++) {
      const r = 10 + rand() * 28;
      ctx.fillStyle = `rgba(${85 + Math.floor(rand() * 35)}, 12, 12, ${0.45 + rand() * 0.4})`;
      ctx.beginPath();
      ctx.arc(64 + (rand() - 0.5) * 44, 64 + (rand() - 0.5) * 44, r * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    return finalizeTexture(c);
  }

  dispose() {
    for (const tex of this.cache.values()) {
      tex.dispose();
    }
    this.cache.clear();
  }
}
