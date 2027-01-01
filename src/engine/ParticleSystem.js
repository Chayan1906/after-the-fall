import * as THREE from 'three';

export class ParticleSystem {
  constructor(scene, maxParticles = 240) {
    this.scene = scene;
    this.maxParticles = maxParticles;
    this.pool = [];
    this.activeCount = 0;

    // Instanced small cubes/shards for crisp, ultra-fast blood/sparks/smoke/debris
    this.geo = new THREE.BoxGeometry(1, 1, 1);
    this.mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, maxParticles);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const white = new THREE.Color(0xffffff);
    for (let i = 0; i < maxParticles; i++) {
      this.mesh.setMatrixAt(i, zero);
      this.mesh.setColorAt(i, white);
      this.pool.push({
        active: false,
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        gravity: 12,
        scale: 0.08,
        life: 0,
        maxLife: 0.5,
        rot: 0,
        rotSpeed: 0
      });
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
    scene.add(this.mesh);

    this.dummy = new THREE.Object3D();
    this.color = new THREE.Color();

    // Tracer lines pool
    this.tracers = [];
    this.tracerGroup = new THREE.Group();
    scene.add(this.tracerGroup);

    // Rain system
    this.rainLines = null;
    this.rainPositions = null;
    this.rainCount = 0;
    this.rainIntensity = 0.65;

    // Floating dust / spores
    this.dustPoints = null;
    this.dustCount = 0;
  }

  initWeather(rainCount = 1000, dustCount = 260) {
    this.disposeWeather();
    this.rainCount = rainCount;
    this.dustCount = dustCount;

    // Rain streaks as LineSegments around camera target
    const rPos = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const x = (Math.random() - 0.5) * 60;
      const y = Math.random() * 28;
      const z = (Math.random() - 0.5) * 60;
      const idx = i * 6;
      rPos[idx] = x; rPos[idx + 1] = y; rPos[idx + 2] = z;
      rPos[idx + 3] = x - 0.08; rPos[idx + 4] = y - 0.85; rPos[idx + 5] = z;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    const rMat = new THREE.LineBasicMaterial({
      color: 0x8fa8b8,
      transparent: true,
      opacity: 0.34,
      depthWrite: false
    });
    this.rainLines = new THREE.LineSegments(rGeo, rMat);
    this.rainLines.frustumCulled = false;
    this.rainPositions = rPos;
    this.scene.add(this.rainLines);

    // Spores / ash dust
    const dPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dPos[i * 3] = (Math.random() - 0.5) * 56;
      dPos[i * 3 + 1] = Math.random() * 11;
      dPos[i * 3 + 2] = (Math.random() - 0.5) * 56;
    }
    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    const dMat = new THREE.PointsMaterial({
      color: 0xb8c0b4,
      size: 0.09,
      transparent: true,
      opacity: 0.38,
      depthWrite: false
    });
    this.dustPoints = new THREE.Points(dGeo, dMat);
    this.dustPoints.frustumCulled = false;
    this.scene.add(this.dustPoints);
  }

  disposeWeather() {
    if (this.rainLines) {
      this.scene.remove(this.rainLines);
      this.rainLines.geometry.dispose();
      this.rainLines.material.dispose();
      this.rainLines = null;
    }
    if (this.dustPoints) {
      this.scene.remove(this.dustPoints);
      this.dustPoints.geometry.dispose();
      this.dustPoints.material.dispose();
      this.dustPoints = null;
    }
  }

  spawnBurst(x, y, z, colorHex, count = 10, speed = 4.5, scale = 0.08, gravity = 14, life = 0.45) {
    let spawned = 0;
    for (let i = 0; i < this.maxParticles && spawned < count; i++) {
      const p = this.pool[i];
      if (p.active) continue;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.16;
      p.y = y + (Math.random() - 0.5) * 0.16;
      p.z = z + (Math.random() - 0.5) * 0.16;
      const theta = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      p.vx = Math.cos(theta) * spd;
      p.vy = (Math.random() * 0.7 + 0.25) * spd;
      p.vz = Math.sin(theta) * spd;
      p.gravity = gravity;
      p.scale = scale * (0.65 + Math.random() * 0.7);
      p.maxLife = life * (0.7 + Math.random() * 0.6);
      p.life = p.maxLife;
      p.rot = Math.random() * Math.PI;
      p.rotSpeed = (Math.random() - 0.5) * 10;
      this.color.setHex(colorHex);
      this.mesh.setColorAt(i, this.color);
      spawned++;
    }
    if (spawned > 0) this.mesh.instanceColor.needsUpdate = true;
  }

  spawnTracer(start, end, colorHex = 0xffdd88, duration = 0.065) {
    const geo = new THREE.BufferGeometry().setFromPoints([start.clone(), end.clone()]);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 });
    const line = new THREE.Line(geo, mat);
    this.tracerGroup.add(line);
    this.tracers.push({ line, life: duration, maxLife: duration });
  }

  update(dt, focusPos, isIndoors = false, elapsedTime = 0) {
    // Update burst particles
    let dirty = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.04) {
        p.y = 0.04;
        p.vy *= -0.25;
        p.vx *= 0.6;
        p.vz *= 0.6;
      }
      p.rot += p.rotSpeed * dt;
      const ratio = p.life / p.maxLife;
      const s = p.scale * (0.35 + ratio * 0.65);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.rot, p.rot * 0.7, 0);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;

    // Tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.tracerGroup.remove(tr.line);
        tr.line.geometry.dispose();
        tr.line.material.dispose();
        this.tracers.splice(i, 1);
      } else {
        tr.line.material.opacity = tr.life / tr.maxLife;
      }
    }

    // Rain around focus
    if (this.rainLines) {
      const targetVis = isIndoors ? 0.0 : this.rainIntensity;
      this.rainLines.visible = targetVis > 0.04;
      this.rainLines.material.opacity = 0.34 * targetVis;
      if (this.rainLines.visible && focusPos) {
        this.rainLines.position.set(focusPos.x, 0, focusPos.z);
        const pos = this.rainPositions;
        const speed = 26 * dt;
        for (let i = 0; i < this.rainCount; i++) {
          const idx = i * 6;
          pos[idx + 1] -= speed;
          pos[idx + 4] -= speed;
          pos[idx] -= 2.2 * dt;
          pos[idx + 3] -= 2.2 * dt;
          if (pos[idx + 1] < 0) {
            const x = (Math.random() - 0.5) * 60;
            const y = 22 + Math.random() * 10;
            const z = (Math.random() - 0.5) * 60;
            pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;
            pos[idx + 3] = x - 0.08; pos[idx + 4] = y - 0.9; pos[idx + 5] = z;
          }
        }
        this.rainLines.geometry.attributes.position.needsUpdate = true;
      }
    }

    // Drifting dust / spores
    if (this.dustPoints && focusPos) {
      this.dustPoints.position.set(focusPos.x, 0, focusPos.z);
      this.dustPoints.rotation.y = elapsedTime * 0.025;
      const arr = this.dustPoints.geometry.attributes.position.array;
      for (let i = 0; i < this.dustCount; i++) {
        arr[i * 3 + 1] += Math.sin(elapsedTime * 0.9 + i) * 0.2 * dt;
      }
      this.dustPoints.geometry.attributes.position.needsUpdate = true;
    }
  }

  dispose() {
    this.disposeWeather();
    this.scene.remove(this.mesh);
    this.geo.dispose();
    this.mat.dispose();
    this.tracers.forEach((t) => {
      this.tracerGroup.remove(t.line);
      t.line.geometry.dispose();
      t.line.material.dispose();
    });
    this.scene.remove(this.tracerGroup);
  }
}
