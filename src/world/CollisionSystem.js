import { clamp } from '../utils/math.js';

export class CollisionSystem {
  constructor() {
    this.boxes = [];
    this.boxMap = new Map();
    this.indoorZones = [];
    this.cellSize = 16;
    this.grid = new Map();
  }

  clear() {
    this.boxes.length = 0;
    this.boxMap.clear();
    this.indoorZones.length = 0;
    this.grid.clear();
  }

  addBox(minX, minY, minZ, maxX, maxY, maxZ, opts = {}) {
    const box = {
      id: opts.id || null,
      minX, minY, minZ, maxX, maxY, maxZ,
      active: opts.active !== false,
      blocksSight: opts.blocksSight !== false,
      blocksBullets: opts.blocksBullets !== false,
      isGround: Boolean(opts.isGround),
      tag: opts.tag || 'solid'
    };
    this.boxes.push(box);
    if (box.id) this.boxMap.set(box.id, box);
    this._indexBox(box);
    return box;
  }

  addCenterBox(cx, cy, cz, sx, sy, sz, opts = {}) {
    return this.addBox(
      cx - sx * 0.5, cy - sy * 0.5, cz - sz * 0.5,
      cx + sx * 0.5, cy + sy * 0.5, cz + sz * 0.5,
      opts
    );
  }

  addIndoorZone(minX, minZ, maxX, maxZ, name) {
    this.indoorZones.push({ minX, minZ, maxX, maxZ, name });
  }

  isIndoors(x, z) {
    for (let i = 0; i < this.indoorZones.length; i++) {
      const z0 = this.indoorZones[i];
      if (x >= z0.minX && x <= z0.maxX && z >= z0.minZ && z <= z0.maxZ) {
        return true;
      }
    }
    return false;
  }

  setBoxActive(id, active) {
    const box = this.boxMap.get(id);
    if (box) box.active = active;
  }

  _indexBox(box) {
    const x0 = Math.floor(box.minX / this.cellSize);
    const x1 = Math.floor(box.maxX / this.cellSize);
    const z0 = Math.floor(box.minZ / this.cellSize);
    const z1 = Math.floor(box.maxZ / this.cellSize);
    for (let gx = x0; gx <= x1; gx++) {
      for (let gz = z0; gz <= z1; gz++) {
        const key = `${gx},${gz}`;
        let list = this.grid.get(key);
        if (!list) {
          list = [];
          this.grid.set(key, list);
        }
        list.push(box);
      }
    }
  }

  _gatherCandidates(minX, minZ, maxX, maxZ) {
    const seen = new Set();
    const out = [];
    const x0 = Math.floor(minX / this.cellSize);
    const x1 = Math.floor(maxX / this.cellSize);
    const z0 = Math.floor(minZ / this.cellSize);
    const z1 = Math.floor(maxZ / this.cellSize);
    for (let gx = x0; gx <= x1; gx++) {
      for (let gz = z0; gz <= z1; gz++) {
        const list = this.grid.get(`${gx},${gz}`);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          if (b.active && !seen.has(b)) {
            seen.add(b);
            out.push(b);
          }
        }
      }
    }
    return out;
  }

  resolveCircle(pos, radius, height = 1.78) {
    const candidates = this._gatherCandidates(
      pos.x - radius - 0.5, pos.z - radius - 0.5,
      pos.x + radius + 0.5, pos.z + radius + 0.5
    );
    const footY = pos.y + 0.25;
    const headY = pos.y + height;

    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < candidates.length; i++) {
        const b = candidates[i];
        if (b.isGround) continue;
        if (headY <= b.minY || footY >= b.maxY) continue;

        const closestX = clamp(pos.x, b.minX, b.maxX);
        const closestZ = clamp(pos.z, b.minZ, b.maxZ);
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          if (distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            pos.x += (dx / dist) * push;
            pos.z += (dz / dist) * push;
          } else {
            // Inside box — push out along shallowest axis
            const left = Math.abs(pos.x - b.minX);
            const right = Math.abs(b.maxX - pos.x);
            const back = Math.abs(pos.z - b.minZ);
            const front = Math.abs(b.maxZ - pos.z);
            const minSide = Math.min(left, right, back, front);
            if (minSide === left) pos.x = b.minX - radius;
            else if (minSide === right) pos.x = b.maxX + radius;
            else if (minSide === back) pos.z = b.minZ - radius;
            else pos.z = b.maxZ + radius;
          }
        }
      }
    }
  }

  raycast(ox, oy, oz, dx, dy, dz, maxDist, mode = 'bullets') {
    const endX = ox + dx * maxDist;
    const endZ = oz + dz * maxDist;
    const minX = Math.min(ox, endX) - 0.5;
    const maxX = Math.max(ox, endX) + 0.5;
    const minZ = Math.min(oz, endZ) - 0.5;
    const maxZ = Math.max(oz, endZ) + 0.5;

    const candidates = this._gatherCandidates(minX, minZ, maxX, maxZ);
    let closestT = maxDist;
    let hit = null;

    for (let i = 0; i < candidates.length; i++) {
      const b = candidates[i];
      if (mode === 'bullets' && !b.blocksBullets) continue;
      if (mode === 'sight' && !b.blocksSight) continue;

      let tMin = 0;
      let tMax = closestT;

      // X slab
      if (Math.abs(dx) < 1e-6) {
        if (ox < b.minX || ox > b.maxX) continue;
      } else {
        const inv = 1 / dx;
        let t1 = (b.minX - ox) * inv;
        let t2 = (b.maxX - ox) * inv;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }
      // Y slab
      if (Math.abs(dy) < 1e-6) {
        if (oy < b.minY || oy > b.maxY) continue;
      } else {
        const inv = 1 / dy;
        let t1 = (b.minY - oy) * inv;
        let t2 = (b.maxY - oy) * inv;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }
      // Z slab
      if (Math.abs(dz) < 1e-6) {
        if (oz < b.minZ || oz > b.maxZ) continue;
      } else {
        const inv = 1 / dz;
        let t1 = (b.minZ - oz) * inv;
        let t2 = (b.maxZ - oz) * inv;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      if (tMin >= 0 && tMin < closestT) {
        closestT = tMin;
        hit = {
          distance: tMin,
          x: ox + dx * tMin,
          y: oy + dy * tMin,
          z: oz + dz * tMin,
          box: b
        };
      }
    }
    return hit;
  }

  hasLineOfSight(ax, ay, az, bx, by, bz) {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.01) return true;
    const hit = this.raycast(ax, ay, az, dx / dist, dy / dist, dz / dist, dist - 0.15, 'sight');
    return !hit;
  }

  getGroundHeight(x, z, currentY = 0) {
    let bestY = 0;
    const candidates = this._gatherCandidates(x - 0.2, z - 0.2, x + 0.2, z + 0.2);
    for (let i = 0; i < candidates.length; i++) {
      const b = candidates[i];
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
        if (b.maxY <= currentY + 0.6 && b.maxY > bestY && (b.isGround || b.maxY <= 1.2)) {
          bestY = b.maxY;
        }
      }
    }
    return bestY;
  }
}
