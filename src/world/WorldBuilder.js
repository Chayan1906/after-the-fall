import * as THREE from 'three';
import { seededRandom } from '../utils/math.js';
import { createLootCrateMesh, Interactable } from '../entities/Interactables.js';
import { NPC } from '../entities/NPC.js';
import { Zombie } from '../entities/Zombie.js';

export class WorldBuilder {
  constructor(scene, collision, texLib, assets = null) {
    this.scene = scene;
    this.collision = collision;
    this.texLib = texLib;
    this.assets = assets;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.interactables = [];
    this.npcs = [];
    this.zombies = [];
    this.flickerLights = [];
    this.beacons = [];
    this.worldLights = []; // Virtual lights — Game dynamically assigns closest 6 GPU PointLights!
    this.chunkProps = []; // Distance-culled prop entries for smooth browser FPS
    this.campfire = null;
    this.zoneFloorMeshes = [];
  }

  _pbr(pbrName, fallbackTex, rx = 1, ry = 1, extras = {}) {
    if (this.assets && this.assets.textures.has(pbrName)) {
      return this.assets.makePBRMaterial(pbrName, rx, ry, extras);
    }
    return new THREE.MeshStandardMaterial({
      map: this.texLib.get(fallbackTex, rx, ry),
      roughness: extras.roughness ?? 0.9,
      metalness: extras.metalness ?? 0.05,
      color: extras.color ?? 0xffffff
    });
  }

  _placeProp(key, x, y, z, targetHeight, rotY = 0, collideSize = null) {
    if (!this.assets || !this.assets.hasModel(key)) return null;
    const prop = this.assets.cloneProp(key, targetHeight, true);
    if (!prop) return null;
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    holder.rotation.y = rotY;
    holder.add(prop);
    this.group.add(holder);
    this.chunkProps.push({ obj: holder, x, z, maxDist: targetHeight > 6 ? 185 : 95 });
    if (collideSize) {
      this.collision.addCenterBox(x, y + collideSize[1] * 0.5, z, collideSize[0], collideSize[1], collideSize[2], { blocksSight: collideSize[1] > 1.8 });
    }
    return holder;
  }

  _registerLight(x, y, z, color, intensity, distance = 22, opts = {}) {
    const entry = {
      x, y, z,
      color,
      base: intensity,
      intensity,
      distance,
      flicker: Boolean(opts.flicker),
      phase: opts.phase ?? Math.random() * 10,
      speed: opts.speed ?? (6 + Math.random() * 5),
      beacon: Boolean(opts.beacon),
      mesh: opts.mesh || null
    };
    this.worldLights.push(entry);
    if (entry.flicker) this.flickerLights.push(entry);
    if (entry.beacon) this.beacons.push(entry);
    return entry;
  }

  _addMesh(geo, mat, x, y, z, opts = {}) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (opts.rx) m.rotation.x = opts.rx;
    if (opts.ry) m.rotation.y = opts.ry;
    if (opts.rz) m.rotation.z = opts.rz;
    m.castShadow = opts.castShadow !== false;
    m.receiveShadow = opts.receiveShadow !== false;
    this.group.add(m);
    return m;
  }

  _addWall(x, z, w, h, d, mat, opts = {}) {
    const y = (opts.yOffset || 0) + h * 0.5;
    const mesh = this._addMesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, {
      castShadow: opts.castShadow !== false,
      receiveShadow: true
    });
    if (opts.collide !== false) {
      this.collision.addCenterBox(x, y, z, w, h, d, {
        id: opts.id || null,
        blocksSight: opts.blocksSight !== false,
        blocksBullets: opts.blocksBullets !== false,
        tag: opts.tag || 'wall'
      });
    }
    return mesh;
  }

  _addFloor(x, z, w, d, mat, y = 0.02) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    this.group.add(m);
    return m;
  }

  _addStreetlamp(x, z, lightColor = 0xffc878, intensity = 10, flicker = false) {
    const glbLamp = this._placeProp('streetlight', x, 0, z, 6.4, 0, [0.4, 3.0, 0.4]);
    if (!glbLamp) {
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: 0.7, metalness: 0.6 });
      this._addMesh(new THREE.CylinderGeometry(0.08, 0.12, 6.2, 6), poleMat, x, 3.1, z);
      this._addMesh(new THREE.BoxGeometry(1.1, 0.12, 0.18), poleMat, x + 0.45, 6.1, z);
      const bulb = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.14, 0.24),
        new THREE.MeshBasicMaterial({ color: lightColor })
      );
      bulb.position.set(x + 0.85, 6.0, z);
      this.group.add(bulb);
    }

    // Soft ground light pool
    const pool = new THREE.Mesh(
      new THREE.CircleGeometry(5.2, 16),
      new THREE.MeshBasicMaterial({
        color: lightColor,
        transparent: true,
        opacity: 0.11,
        depthWrite: false
      })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x + 0.6, 0.06, z);
    this.group.add(pool);

    this._registerLight(x + 0.6, 5.7, z, lightColor, intensity, 22, { flicker });
  }

  _addCar(x, z, rotY = 0, color = 0x5c3632, isBus = false) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.35 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x162026, roughness: 0.25, metalness: 0.5 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.95 });

    if (isBus) {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.5, 9.6), bodyMat);
      hull.position.y = 1.65;
      hull.castShadow = true;
      hull.receiveShadow = true;
      g.add(hull);
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(2.84, 0.28, 9.62),
        new THREE.MeshStandardMaterial({ color: 0xc8a446, roughness: 0.8 })
      );
      stripe.position.y = 1.25;
      g.add(stripe);
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.9, 8.2), glassMat);
      win.position.y = 2.18;
      g.add(win);
      for (const sx of [-1.3, 1.3]) {
        for (const sz of [-3.1, 3.1]) {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.35, 10), wheelMat);
          w.rotation.z = Math.PI / 2;
          w.position.set(sx, 0.55, sz);
          g.add(w);
        }
      }
      this.group.add(g);
      const sx = Math.abs(Math.cos(rotY)) * 2.9 + Math.abs(Math.sin(rotY)) * 9.7;
      const sz = Math.abs(Math.sin(rotY)) * 2.9 + Math.abs(Math.cos(rotY)) * 9.7;
      this.collision.addCenterBox(x, 1.3, z, sx, 2.6, sz, { tag: 'vehicle' });
    } else {
      const lower = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.72, 4.15), bodyMat);
      lower.position.y = 0.72;
      lower.castShadow = true;
      lower.receiveShadow = true;
      g.add(lower);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.62, 2.25), bodyMat);
      cabin.position.set(0, 1.32, -0.2);
      cabin.castShadow = true;
      g.add(cabin);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.44, 1.85), glassMat);
      glass.position.set(0, 1.3, -0.2);
      g.add(glass);
      for (const sx of [-0.95, 0.95]) {
        for (const sz of [-1.25, 1.25]) {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.25, 8), wheelMat);
          w.rotation.z = Math.PI / 2;
          w.position.set(sx, 0.36, sz);
          g.add(w);
        }
      }
      this.group.add(g);
      const sx = Math.abs(Math.cos(rotY)) * 2.0 + Math.abs(Math.sin(rotY)) * 4.2;
      const sz = Math.abs(Math.sin(rotY)) * 2.0 + Math.abs(Math.cos(rotY)) * 4.2;
      this.collision.addCenterBox(x, 0.85, z, sx, 1.7, sz, { tag: 'vehicle', blocksSight: false });
    }
  }

  _addTree(x, z, scale = 1.0, isPine = null) {
    const usePine = isPine !== null ? isPine : (Math.abs(Math.sin(x * 1.7 + z * 0.9)) > 0.35);
    const key = usePine ? (Math.sin(x + z) > 0 ? 'pine1' : 'pine2') : 'dead_tree';
    const glb = this._placeProp(key, x, 0, z, (usePine ? 8.6 : 6.4) * scale, x * 1.3 + z, [0.65 * scale, 2.8, 0.65 * scale]);
    if (glb) return;

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2f24, roughness: 0.96 });
    if (usePine) {
      // Tall layered conifer pine matching ref3 & ref4
      const h = 7.6 * scale;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.28 * scale, h, 7), trunkMat);
      trunk.position.set(x, h * 0.5, z);
      trunk.castShadow = true;
      this.group.add(trunk);
      const needleMat = new THREE.MeshStandardMaterial({ color: 0x263b2a, roughness: 0.92 });
      const needleLight = new THREE.MeshStandardMaterial({ color: 0x334d34, roughness: 0.92 });
      [
        [2.6, 3.6, 3.2, needleMat],
        [2.1, 3.2, 5.1, needleLight],
        [1.55, 2.8, 6.8, needleMat],
        [0.95, 2.2, 8.2, needleLight]
      ].forEach(([r, ch, cy]) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(r * scale, ch * scale, 7), cy > 6 ? needleLight : needleMat);
        cone.position.set(x, cy * scale, z);
        cone.castShadow = true;
        this.group.add(cone);
      });
    } else {
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f4929, roughness: 0.92 });
      const leafHi = new THREE.MeshStandardMaterial({ color: 0x446334, roughness: 0.92 });
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * scale, 0.34 * scale, 4.2 * scale, 7), trunkMat);
      trunk.position.set(x, 2.1 * scale, z);
      trunk.castShadow = true;
      const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.0 * scale, 0), leafMat);
      c1.position.set(x, 4.8 * scale, z);
      c1.castShadow = true;
      const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5 * scale, 0), leafHi);
      c2.position.set(x + 0.8 * scale, 5.4 * scale, z - 0.45 * scale);
      const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35 * scale, 0), leafMat);
      c3.position.set(x - 0.75 * scale, 4.4 * scale, z + 0.55 * scale);
      this.group.add(trunk, c1, c2, c3);
    }
    this.collision.addCenterBox(x, 1.4, z, 0.62 * scale, 2.8, 0.62 * scale, { blocksSight: false, blocksBullets: true });
  }

  _addShrubCluster(x, z, scale = 1.0) {
    if (this._placeProp('bush1', x, 0, z, 1.35 * scale, x + z, null)) return;
    const m1 = new THREE.MeshStandardMaterial({ color: 0x354d2b, roughness: 0.95 });
    const m2 = new THREE.MeshStandardMaterial({ color: 0x4c6835, roughness: 0.95 });
    for (let i = 0; i < 3; i++) {
      const ang = i * 2.1 + x * 0.3;
      const r = (0.5 + (i % 2) * 0.28) * scale;
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), i === 1 ? m2 : m1);
      bush.scale.set(1.2, 0.65, 1.15);
      bush.position.set(x + Math.cos(ang) * 0.48 * scale, r * 0.38, z + Math.sin(ang) * 0.48 * scale);
      this.group.add(bush);
    }
  }

  _addIvyDrape(x, y, z, w, h, rotY = 0) {
    const mat = new THREE.MeshStandardMaterial({
      map: this.texLib.get('ivy', Math.max(1, Math.round(w / 5)), 1),
      transparent: true,
      alphaTest: 0.15,
      side: THREE.DoubleSide,
      roughness: 0.92
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    this.group.add(m);
  }

  _addSurvivorTent(x, z, rotY = 0, glowWarm = true) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const canvasMat = new THREE.MeshStandardMaterial({
      color: glowWarm ? 0x62706b : 0x3d4d44,
      emissive: glowWarm ? 0x4a3114 : 0x000000,
      emissiveIntensity: glowWarm ? 0.45 : 0,
      roughness: 0.9
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x26292d, roughness: 0.7, metalness: 0.5 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.3, 4.2), canvasMat);
    body.position.y = 1.15;
    body.castShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.0, 1.5, 4), canvasMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.06, 1, 0.8);
    roof.position.y = 3.0;
    const door = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 1.9),
      new THREE.MeshBasicMaterial({ color: glowWarm ? 0xffcc70 : 0x161a1c, transparent: true, opacity: 0.85 })
    );
    door.position.set(0, 0.95, 2.12);
    const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), frameMat);
    poleL.position.set(-2.75, 1.2, 2.05);
    const poleR = poleL.clone();
    poleR.position.x = 2.75;
    g.add(body, roof, door, poleL, poleR);
    this.group.add(g);
    this.collision.addCenterBox(x, 1.2, z, Math.abs(Math.cos(rotY)) * 5.6 + Math.abs(Math.sin(rotY)) * 4.2, 2.4, Math.abs(Math.sin(rotY)) * 5.6 + Math.abs(Math.cos(rotY)) * 4.2);
    if (glowWarm) {
      this._registerLight(x + Math.sin(rotY) * 2.8, 1.8, z + Math.cos(rotY) * 2.8, 0xffb854, 16, 22);
    }
  }

  _addLoot(id, label, kind, x, z, lootItems) {
    let group;
    let glow;
    const phKey = kind === 'military' ? 'ph_crate_mil' : kind === 'medical' ? 'firstaid' : null;
    const model = phKey && this.assets?.hasModel(phKey)
      ? this.assets.cloneProp(phKey, kind === 'medical' ? 0.52 : 0.78, true)
      : null;

    if (model) {
      group = new THREE.Group();
      group.position.set(x, 0, z);
      group.add(model);
      glow = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        new THREE.MeshBasicMaterial({ color: kind === 'medical' ? 0xff5a4f : 0xa3d96c, transparent: true, opacity: 0.9 })
      );
      glow.position.y = (kind === 'medical' ? 0.52 : 0.78) + 0.32;
      group.add(glow);
    } else {
      const made = createLootCrateMesh(this.texLib, kind);
      group = made.group;
      glow = made.glow;
      group.position.set(x, 0, z);
    }
    this.group.add(group);
    const it = new Interactable({
      id, type: 'loot', label, x, z, radius: 2.8, loot: lootItems, mesh: group, glowMesh: glow
    });
    this.interactables.push(it);
    return it;
  }

  _addWeaponPickup(id, label, weaponId, ammo, x, z, color = 0xffcb6b) {
    const g = new THREE.Group();
    g.position.set(x, 0.78, z);
    const crate = this._placeProp('ph_crate_mil', x, 0, z, 0.68, 0.3, null);
    if (!crate) {
      const ped = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 0.68, 0.8),
        this._pbr('rust', 'rustMetal', 1, 1, { roughness: 0.7, metalness: 0.4 })
      );
      ped.position.set(x, 0.34, z);
      ped.castShadow = true;
      ped.receiveShadow = true;
      this.group.add(ped);
    }

    const wKey = weaponId === 'pistol' ? 'w_pistol' : weaponId === 'shotgun' ? 'w_shotgun' : 'w_rifle';
    const wModel = this.assets?.hasModel(wKey)
      ? this.assets.cloneProp(wKey, weaponId === 'pistol' ? 0.36 : 0.45, true)
      : null;
    if (wModel) {
      wModel.rotation.y = Math.PI * 0.25;
      g.add(wModel);
    } else {
      const gun = new THREE.Mesh(
        new THREE.BoxGeometry(weaponId === 'pistol' ? 0.42 : 0.92, 0.16, 0.18),
        new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.35, metalness: 0.85 })
      );
      g.add(gun);
    }
    const glow = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color })
    );
    glow.position.y = 0.45;
    g.add(glow);
    this.group.add(g);

    const it = new Interactable({
      id, type: 'weapon', label, weaponId, weaponAmmo: ammo, x, z, radius: 2.9, mesh: g, glowMesh: glow
    });
    this.interactables.push(it);
    return it;
  }

  _addNote(id, label, noteId, x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0.78, z);
    const paper = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.02, 0.4),
      new THREE.MeshStandardMaterial({ color: 0xe6dec6, roughness: 0.85, emissive: 0x332b1c })
    );
    const glow = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.09, 0),
      new THREE.MeshBasicMaterial({ color: 0x7ad4ff })
    );
    glow.position.y = 0.32;
    g.add(paper, glow);
    this.group.add(g);
    const it = new Interactable({
      id,
      type: 'note',
      label,
      noteId,
      x,
      z,
      radius: 2.7,
      mesh: g,
      glowMesh: glow
    });
    this.interactables.push(it);
    return it;
  }

  _addDoor(id, label, x, z, w, h, d, mat, opts = {}) {
    const mesh = this._addMesh(new THREE.BoxGeometry(w, h, d), mat, x, h * 0.5, z);
    const boxId = `doorbox_${id}`;
    this.collision.addCenterBox(x, h * 0.5, z, w, h, d, {
      id: boxId,
      blocksSight: true,
      blocksBullets: true,
      tag: 'door'
    });
    const it = new Interactable({
      id,
      type: 'door',
      label,
      x,
      z,
      radius: opts.radius || 3.4,
      locked: Boolean(opts.locked),
      requiredKey: opts.requiredKey || null,
      doorMesh: mesh,
      doorBoxId: boxId,
      doorOpenOffset: opts.openOffset || new THREE.Vector3(0, h + 0.2, 0)
    });
    this.interactables.push(it);
    return it;
  }

  _addBloodDecal(x, z, size = 1.6) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({
        map: this.texLib.get('blood'),
        transparent: true,
        opacity: 0.78,
        depthWrite: false
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.random() * Math.PI * 2;
    m.position.set(x, 0.04, z);
    this.group.add(m);
  }

  build() {
    const rand = seededRandom(2031);

    // Base overgrown earth terrain
    const grassMat = new THREE.MeshStandardMaterial({
      map: this.texLib.get('grass', 36, 36),
      roughness: 0.96,
      metalness: 0.0
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), grassMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.group.add(ground);

    // Outer quarantine border walls (subtle ruined skyline perimeter)
    const borderMat = new THREE.MeshStandardMaterial({
      map: this.texLib.get('concreteDark', 20, 1),
      roughness: 0.95
    });
    this._addWall(0, -112, 226, 6, 2, borderMat, { castShadow: false });
    this._addWall(0, 112, 226, 6, 2, borderMat, { castShadow: false });
    this._addWall(-112, 0, 2, 6, 226, borderMat, { castShadow: false });
    this._addWall(112, 0, 2, 6, 226, borderMat, { castShadow: false });

    // Distant city silhouette skyline for moody parallax depth
    const skyBuildMat = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.95 });
    for (let i = 0; i < 32; i++) {
      const ang = (i / 32) * Math.PI * 2;
      const r = 128 + rand() * 24;
      const h = 18 + rand() * 38;
      const w = 10 + rand() * 14;
      const d = 10 + rand() * 14;
      this._addMesh(new THREE.BoxGeometry(w, h, d), skyBuildMat, Math.cos(ang) * r, h * 0.5, Math.sin(ang) * r, {
        castShadow: false, receiveShadow: false
      });
    }

    // Build all 11 interconnected zones
    this._buildRoads();
    this._buildHospital();
    this._buildShoppingDistrict();
    this._buildParkingArea();
    this._buildPoliceStation();
    this._buildCityStreets(rand);
    this._buildRadioOutpost();
    this._buildShelter();
    this._buildTunnel();
    this._buildBioLab();
    this._buildCheckpoint();
    this._buildSector9();

    // Populate initial zombies & attach real rigged GLB models!
    this._spawnWorldZombies();
    if (this.assets) {
      this.zombies.forEach((z) => z.attachGLTFModel(this.assets));
      this.npcs.forEach((n) => n.attachGLTFModel(this.assets));
    }

    return {
      interactables: this.interactables,
      npcs: this.npcs,
      zombies: this.zombies,
      flickerLights: this.flickerLights,
      beacons: this.beacons,
      worldLights: this.worldLights,
      chunkProps: this.chunkProps,
      campfire: this.campfire
    };
  }

  _buildRoads() {
    const roadNS = this._pbr('asphalt', 'roadStripe', 2, 16, { roughness: 0.44, metalness: 0.1 });
    const ewTex = this.texLib.get('roadStripe', 1, 8).clone();
    ewTex.needsUpdate = true;
    ewTex.center.set(0.5, 0.5);
    ewTex.rotation = Math.PI / 2;
    const roadEW = new THREE.MeshStandardMaterial({ map: ewTex, roughness: 0.52, metalness: 0.08 });
    const asphalt = this._pbr('asphalt', 'asphalt', 4, 4, { roughness: 0.46, metalness: 0.08 });
    const sidewalk = this._pbr('concrete', 'concrete', 4, 1, { roughness: 0.88 });

    // Main N-S Avenue (x = 0)
    this._addFloor(0, 12, 16, 130, roadNS, 0.03);
    // Crisp faded yellow center stripes over real Poly Haven asphalt
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xc8a446, transparent: true, opacity: 0.55 });
    for (let z = -42; z <= 68; z += 8) {
      this._addFloor(0, z, 0.24, 3.8, stripeMat, 0.045);
    }
    this._addFloor(-9.5, 12, 3, 130, sidewalk, 0.05);
    this._addFloor(9.5, 12, 3, 130, sidewalk, 0.05);

    // Cross E-W Street (z = 20)
    this._addFloor(0, 20, 124, 14, roadEW, 0.028);

    // Hospital North-South Connector up to Tunnel & Radio Outpost (x = -42, z = -24..62)
    this._addFloor(-42, 19, 11, 86, asphalt, 0.026);
    this._addFloor(-50, -6, 14, 9, asphalt, 0.026);
    // Hospital East Drive (z = 58, x = -48..48 connecting Hospital, Avenue & Police Station)
    this._addFloor(0, 58, 96, 9, asphalt, 0.025);
    this._addFloor(6, -64, 68, 11, asphalt, 0.026);
  }

  _buildHospital() {
    // Real Poly Haven PBR damp cracked tile floor & damaged plaster walls!
    const floorMat = this._pbr('tile', 'hospitalTile', 6, 6, { roughness: 0.32, metalness: 0.14 });
    const wallMat = this._pbr('plaster', 'hospitalWall', 2, 1, { roughness: 0.82, color: 0x99aba9 });
    const ceilMat = new THREE.MeshStandardMaterial({ map: this.texLib.get('hospitalCeiling', 5, 5), roughness: 0.92 });
    const doorMat = new THREE.MeshStandardMaterial({ map: this.texLib.get('doorHospital'), roughness: 0.52, metalness: 0.25 });

    // St. Jude Hospital footprint: x -76..-48, z 46..72
    this._addFloor(-62, 59, 28, 26, floorMat, 0.04);
    this.collision.addIndoorZone(-76, 46, -48, 72, 'St. Jude Hospital');

    // Dropped acoustic grid ceiling with broken dark tile patches
    this._addMesh(new THREE.BoxGeometry(28.5, 0.4, 26.5), ceilMat, -62, 6.2, 59, { castShadow: false });
    // Glowing overhead fluorescent ceiling tube fixtures
    const tubeMat = new THREE.MeshBasicMaterial({ color: 0xd9f7f2 });
    this._addMesh(new THREE.BoxGeometry(2.6, 0.08, 0.35), tubeMat, -62, 5.95, 65.5, { castShadow: false, receiveShadow: false });
    this._addMesh(new THREE.BoxGeometry(2.6, 0.08, 0.35), tubeMat, -55, 5.95, 54, { castShadow: false, receiveShadow: false });
    // Dangling broken cables from ceiling (ref2 atmosphere!)
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.9 });
    [[-64.2, 5.0, 62.5, 2.0], [-52.4, 5.1, 57.5, 1.8], [-58.5, 5.2, 65.0, 1.5]].forEach(([cx, cy, cz, len]) => {
      this._addMesh(new THREE.CylinderGeometry(0.025, 0.02, len, 5), cableMat, cx, cy, cz, { castShadow: false });
    });
    // Exposed corridor wall pipes
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x454c4e, roughness: 0.55, metalness: 0.65 });
    this._addMesh(new THREE.CylinderGeometry(0.08, 0.08, 26, 8), pipeMat, -62, 4.9, 71.4, { rz: Math.PI / 2, castShadow: false });
    this._addMesh(new THREE.CylinderGeometry(0.08, 0.08, 26, 8), pipeMat, -62, 4.9, 46.6, { rz: Math.PI / 2, castShadow: false });

    // Exterior walls
    this._addWall(-62, 72, 28, 6.2, 0.8, wallMat); // South
    this._addWall(-62, 46, 28, 6.2, 0.8, wallMat); // North
    this._addWall(-76, 59, 0.8, 6.2, 26, wallMat); // West

    // East wall with wide exit double-door opening at z = 55.5..60.5
    this._addWall(-48, 50.7, 0.8, 6.2, 9.4, wallMat);
    this._addWall(-48, 66.3, 0.8, 6.2, 11.4, wallMat);
    this._addDoor('hospital_exit_door', 'Hospital Exit Doors', -48, 58, 0.45, 3.6, 5.0, doorMat);

    // Interior Ward 3B partition wall (separates starting room z: 60..72 from lobby z: 46..60)
    this._addWall(-69.5, 60, 12, 5.5, 0.55, wallMat);
    this._addWall(-54.5, 60, 12, 5.5, 0.55, wallMat);
    // Open doorway between x = -63.5 and -60.5

    // Real GLB Hospital Beds (fallback to procedural frame)
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x8e9996, roughness: 0.4, metalness: 0.55 });
    const sheetMat = new THREE.MeshStandardMaterial({ color: 0xaab5b0, roughness: 0.92 });
    const bloodSheet = new THREE.MeshStandardMaterial({ color: 0x6f3936, roughness: 0.95 });
    const bedCoords = [
      [-70, 68, 0], [-54, 68, 0], [-70, 52, Math.PI * 0.12]
    ];
    bedCoords.forEach(([bx, bz, rot], idx) => {
      const realBed = this._placeProp('bed', bx, 0, bz, 0.92, rot, [1.2, 1.0, 2.2]);
      if (!realBed) {
        const bed = new THREE.Group();
        bed.position.set(bx, 0, bz);
        bed.rotation.y = rot;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.42, 2.2), frameMat);
        frame.position.y = 0.5; frame.castShadow = true;
        const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.2, 2.08), idx === 2 ? bloodSheet : sheetMat);
        mattress.position.y = 0.78;
        bed.add(frame, mattress);
        this.group.add(bed);
        this.collision.addCenterBox(bx, 0.5, bz, 1.2, 1.0, 2.2, { blocksSight: false });
      }
    });
    // Real Poly Haven photorealistic rolling tool/medical cart + chairs + trashbag!
    this._placeProp('ph_tool_cart', -59.2, 0, 62.2, 0.96, 0.3, null);
    this._placeProp('chair', -64.8, 0, 68.5, 0.92, -0.6, null);
    this._placeProp('ph_trashbag', -73, 0, 62, 0.62, 0.8, null);

    // Environmental Storytelling Props (matching ref2.jpg!)
    // Abandoned wheelchair near exit doors
    const wc = new THREE.Group();
    wc.position.set(-51.6, 0, 55.2);
    wc.rotation.y = -0.85;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.52), new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.9 }));
    seat.position.y = 0.54;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.58, 0.08), new THREE.MeshStandardMaterial({ color: 0x453d38, roughness: 0.9 }));
    back.position.set(0, 0.86, -0.24);
    const wheelGeo = new THREE.TorusGeometry(0.32, 0.032, 6, 16);
    const wL = new THREE.Mesh(wheelGeo, frameMat); wL.rotation.y = Math.PI / 2; wL.position.set(-0.32, 0.34, 0);
    const wR = wL.clone(); wR.position.x = 0.32;
    wc.add(seat, back, wL, wR);
    this.group.add(wc);

    // Duplicate procedural cart removed — replaced cleanly by Poly Haven tool_cart above!
    // Tipped vending/water cooler cabinet in hallway
    const tipped = this._addMesh(new THREE.BoxGeometry(0.68, 1.5, 0.72), new THREE.MeshStandardMaterial({ color: 0x62706f, roughness: 0.65 }), -66.5, 0.36, 56.8, { rz: Math.PI / 2 - 0.08, ry: 0.22 });
    tipped.castShadow = true;

    // Scattered loose papers & debris across Ward 3B & lobby
    const paperMat = new THREE.MeshBasicMaterial({ color: 0xc8c2b2 });
    [[-64, 64.5, 0.4], [-61.2, 62.8, -0.5], [-58, 57, 1.1], [-53.5, 59.5, 0.2], [-63, 55.2, 2.0]].forEach(([px, pz, r]) => {
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.42), paperMat);
      sheet.rotation.x = -Math.PI / 2;
      sheet.rotation.z = r;
      sheet.position.set(px, 0.05, pz);
      this.group.add(sheet);
    });

    // Small teddy bear keepsake relic near Ward 3B wall (emotional storytelling from ref2!)
    const bearMat = new THREE.MeshStandardMaterial({ color: 0x7c5b3e, roughness: 0.95 });
    const bear = new THREE.Group();
    bear.position.set(-67.2, 0, 61.1);
    bear.rotation.y = 0.6;
    const bBody = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), bearMat); bBody.position.y = 0.22;
    const bHead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), bearMat); bHead.position.y = 0.44;
    const earL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), bearMat); earL.position.set(-0.1, 0.56, 0);
    const earR = earL.clone(); earR.position.x = 0.1;
    bear.add(bBody, bHead, earL, earR);
    this.group.add(bear);

    // Reception desk
    this._addWall(-56, 51.5, 5.2, 1.15, 1.1, new THREE.MeshStandardMaterial({ map: this.texLib.get('wood'), roughness: 0.8 }), {
      blocksSight: false
    });

    // Blood stains & hospital signage glow
    this._addBloodDecal(-64, 57, 2.4);
    this._addBloodDecal(-51, 59, 1.9);
    this._addBloodDecal(-66.8, 60.8, 1.5);

    // Iconic warm red-orange glowing "EXIT" sign above frosted double doors (ref2.jpg!)
    const exitSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.48, 1.45),
      new THREE.MeshBasicMaterial({ map: this.texLib.get('exitSign') })
    );
    exitSign.position.set(-48.55, 4.18, 58);
    this.group.add(exitSign);

    // Flickering fluorescent hospital lights + warm orange EXIT contrast (pooled virtual lights)
    this._registerLight(-62, 5.2, 66, 0xc8e4f0, 20, 28, { flicker: true, phase: 0.4, speed: 9.5 });
    this._registerLight(-54, 5.2, 54, 0xbfd8e6, 18, 26, { flicker: true, phase: 2.1, speed: 12.0 });
    this._registerLight(-50, 3.8, 58, 0xff784f, 14, 18);

    // Bedside table under Mira's note so it never floats in mid-air
    const standMat = new THREE.MeshStandardMaterial({ map: this.texLib.get('wood'), roughness: 0.85 });
    this._addMesh(new THREE.BoxGeometry(0.82, 0.74, 0.72), standMat, -65.5, 0.37, 67);
    this.collision.addCenterBox(-65.5, 0.37, 67, 0.84, 0.76, 0.74, { blocksSight: false });

    // Starter items inside hospital
    this._addLoot('hosp_med_cabinet', 'Medical Cabinet', 'medical', -68, 63, [
      { id: 'bandage', qty: 2 },
      { id: 'alcohol', qty: 1 },
      { id: 'water_bottle', qty: 1 }
    ]);
    this._addLoot('hosp_supply_bag', 'Emergency Bag', 'supply', -58, 69, [
      { id: 'canned_food', qty: 1 },
      { id: 'cloth', qty: 2 },
      { id: 'ammo_9mm', qty: 12 }
    ]);
    this._addWeaponPickup('pickup_pistol', 'M9 Service Pistol', 'pistol', 10, -56, 53.5, 0xffd166);
    this._addNote('note_hospital', 'Torn Note from Mira', 'hospital_note', -65.5, 67);
  }

  _buildCityStreets(rand) {
    const facadeMat = new THREE.MeshStandardMaterial({ map: this.texLib.get('windowFacade', 2, 2), roughness: 0.86 });
    const brickMat = this._pbr('brick', 'brick', 3, 2, { roughness: 0.9 });
    const brickDarkMat = this._pbr('brick', 'brickDark', 2, 2, { roughness: 0.92, color: 0x7c7874 });
    const roofMat = this._pbr('concrete', 'concreteDark', 2, 2, { roughness: 0.95 });

    // Real 3D Quaternius City Buildings accenting major intersections!
    this._placeProp('building1', -23, 0, 1, 16, Math.PI * 0.5, [15, 16, 15]);
    this._placeProp('building3', 23, 0, -1, 15, -Math.PI * 0.5, [14, 15, 14]);
    this._placeProp('ph_covered_car', -3.6, 0, 28, 1.5, 0.25, [2.1, 1.5, 4.2]);
    this._placeProp('trashcan', -10.2, 0, 34, 1.05, 0, null);
    this._placeProp('ph_trashbag', 10.6, 0, 28, 0.65, 1.2, null);
    this._placeProp('sign_stop', -9.2, 0, 12, 2.65, 0, null);
    this._placeProp('ph_barrel', 10.5, 0, 4, 0.92, 0, null);
    this._placeProp('gascan', -10.4, 0, 42, 0.48, 0.5, null);

    // Ruined multi-story city buildings framing the streets
    const buildings = [
      [-23, 72, 20, 11, 14, brickMat],
      [23, 73, 20, 15, 16, facadeMat],
      [-70, 32, 16, 12, 14, brickDarkMat],
      [-86, 60, 14, 16, 22, facadeMat],
      [88, 6, 14, 11, 18, brickMat]
    ];

    buildings.forEach(([x, z, w, h, d, mat]) => {
      this._addWall(x, z, w, h, d, mat);
      this._addMesh(new THREE.BoxGeometry(w + 0.6, 0.5, d + 0.6), roofMat, x, h + 0.25, z, { castShadow: false });
      // Lush hanging ivy vine curtains draped down building facades (ref1.jpg!)
      this._addIvyDrape(x + (x < 0 ? w * 0.5 + 0.14 : -w * 0.5 - 0.14), h * 0.58, z, Math.min(d * 0.9, 14), h * 0.72, Math.PI / 2);
      this._addIvyDrape(x, h * 0.62, z + (z > 20 ? -d * 0.5 - 0.14 : d * 0.5 + 0.14), Math.min(w * 0.85, 13), h * 0.68, 0);
    });

    // Abandoned cars & wrecked city bus along avenues (vintage faded red & cream like ref1.jpg!)
    this._addCar(-3.2, 46, 0.14, 0x8f2e28, false);
    this._addCar(3.5, 34, -0.22, 0x8f8872, false);
    this._addCar(0.8, 8, 0.36, 0x755f2e, true); // Iconic wrecked yellow/brown bus!
    this._addCar(-18, 22, 1.48, 0x454a42, false);
    this._addCar(24, 17, 1.68, 0x7c312b, false);
    this._addCar(-34, 55, 0.55, 0x3b4d4a, false);
    this._addCar(-44, 38, -0.1, 0x8f2d27, false);
    this._addCar(4.2, -14, 0.1, 0x5c605c, false);

    // Streetlamps (some flickering ominously)
    this._addStreetlamp(-10.5, 58, 0xffb86c, 9, true);
    this._addStreetlamp(9.5, 42, 0xffc67d, 10, false);
    this._addStreetlamp(-10.5, 24, 0xffc67d, 11, true);
    this._addStreetlamp(9.5, 6, 0xffb86c, 9, false);
    this._addStreetlamp(-10.5, -14, 0xffc67d, 10, true);
    this._addStreetlamp(-34, 20, 0xffc67d, 9, false);
    this._addStreetlamp(28, 20, 0xffc67d, 9, true);

    // Overgrown pine + broadleaf trees reclaiming the streets (ref1 & ref4!)
    const treeSpots = [
      [-12, 66], [13, 62], [-12, 29], [13, 29], [-35, 36], [-32, 8],
      [35, 48], [46, 52], [-46, 78], [-82, 20], [-82, -2], [12, -2],
      [34, -18], [52, -32], [18, 86], [-15, 86], [-56, 86], [70, 84],
      // Forest framing around Mercy Haven camp & approach (ref3!)
      [35, 4], [34, 34], [90, 14], [90, 26], [88, -6], [52, 46], [66, 46], [42, -12], [62, -12]
    ];
    treeSpots.forEach(([tx, tz]) => this._addTree(tx, tz, 0.9 + rand() * 0.55));

    // Overgrown shrubs & weeds hugging curbs, cars, and avenue edges
    [
      [-9, 44], [9, 36], [-7.5, 29], [8.5, 16], [-11, 52], [11, 50],
      [-5.5, 48], [6.2, 32], [-13, 14], [12, 4], [-34, 48], [-39, 28],
      [36, 26], [36, 12], [-12, 60], [12, 58], [-4, 14], [10, -8]
    ].forEach(([bx, bz]) => this._addShrubCluster(bx, bz, 0.8 + rand() * 0.7));

    // City loot containers
    this._addLoot('city_crate_1', 'Abandoned Supply Crate', 'supply', -14, 48, [
      { id: 'canned_food', qty: 2 },
      { id: 'water_bottle', qty: 2 },
      { id: 'cloth', qty: 2 }
    ]);
    this._addLoot('city_crate_2', 'Ransacked Backpack', 'supply', 11, 31, [
      { id: 'ammo_9mm', qty: 14 },
      { id: 'bandage', qty: 1 },
      { id: 'scrap_metal', qty: 3 }
    ]);
    this._addLoot('city_med_1', 'Ambulance Kit', 'medical', -34, 52, [
      { id: 'medkit', qty: 1 },
      { id: 'alcohol', qty: 2 },
      { id: 'bandage', qty: 1 }
    ]);
    this._addLoot('city_ammo_1', 'Police Trunk Crate', 'military', -3, 14, [
      { id: 'ammo_9mm', qty: 16 },
      { id: 'gunpowder', qty: 3 },
      { id: 'scrap_metal', qty: 2 }
    ]);
    this._addLoot('city_fridge_1', 'Broken Diner Cooler', 'fridge', 14, 10, [
      { id: 'dirty_water', qty: 2 },
      { id: 'protein_bar', qty: 2 }
    ]);
    this._addNote('note_city', 'Evacuation Flyer (Oct 2031)', 'city_note', -12, 36);
  }

  _buildRadioOutpost() {
    const concreteMat = new THREE.MeshStandardMaterial({ map: this.texLib.get('concrete', 3, 1), roughness: 0.9 });
    const metalMat = new THREE.MeshStandardMaterial({ map: this.texLib.get('rustMetal'), roughness: 0.65, metalness: 0.5 });
    const sandMat = new THREE.MeshStandardMaterial({ map: this.texLib.get('sandbag', 2, 1), roughness: 0.95 });

    // Concrete pad
    this._addFloor(-60, -7, 30, 26, new THREE.MeshStandardMaterial({ map: this.texLib.get('concreteDark', 3, 3), roughness: 0.92 }), 0.04);

    // Perimeter low walls with south & east entries
    this._addWall(-75, -7, 0.8, 3.2, 26, concreteMat);
    this._addWall(-60, -20, 30, 3.2, 0.8, concreteMat);
    this._addWall(-68, 6, 14, 3.2, 0.8, concreteMat);
    this._addWall(-45, -15, 0.8, 3.2, 10, concreteMat);

    // Sandbag bunker
    this._addWall(-56, -2, 6, 1.1, 0.9, sandMat, { blocksSight: false });

    // Tall iconic radio tower
    const towerBaseX = -65;
    const towerBaseZ = -11;
    for (const dx of [-1.4, 1.4]) {
      for (const dz of [-1.4, 1.4]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 22, 6), metalMat);
        leg.position.set(towerBaseX + dx * 0.7, 11, towerBaseZ + dz * 0.7);
        this.group.add(leg);
      }
    }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.35, 28, 6), metalMat);
    mast.position.set(towerBaseX, 14, towerBaseZ);
    this.group.add(mast);
    this.collision.addCenterBox(towerBaseX, 2, towerBaseZ, 3.0, 4.0, 3.0);

    // Pulsing red aviation beacon at top
    const beaconMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff3b30 })
    );
    beaconMesh.position.set(towerBaseX, 28.4, towerBaseZ);
    this.group.add(beaconMesh);
    this._registerLight(towerBaseX, 28, towerBaseZ, 0xff4a3a, 14, 28, { beacon: true, phase: 0, mesh: beaconMesh });

    // Radio Transceiver Shed / Console (Mission 3)
    const consoleMesh = this._addWall(-56, -8, 3.2, 1.5, 1.4, new THREE.MeshStandardMaterial({ color: 0x3b4447, roughness: 0.5, metalness: 0.6 }));
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.48, 0.1),
      new THREE.MeshBasicMaterial({ color: 0x4be6a6 })
    );
    screen.position.set(-56, 1.25, -7.25);
    this.group.add(screen);
    const consoleGlow = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({ color: 0x4be6a6 })
    );
    consoleGlow.position.set(-56, 2.35, -8);
    this.group.add(consoleGlow);
    this._registerLight(-56, 2.8, -6.5, 0x4be6a6, 10, 15);

    this.interactables.push(new Interactable({
      id: 'radio_console',
      type: 'radio',
      label: 'Emergency Radio Transceiver',
      x: -56,
      z: -6.4,
      radius: 3.4,
      mesh: consoleMesh,
      glowMesh: consoleGlow
    }));

    this._addWeaponPickup('pickup_shotgun', 'Tactical Shotgun', 'shotgun', 6, -69, -2, 0xe86b4f);
    this._addLoot('radio_supply', 'Technician Locker', 'military', -70, -14, [
      { id: 'ammo_shell', qty: 10 },
      { id: 'battery', qty: 2 },
      { id: 'gunpowder', qty: 3 }
    ]);
    this._addLoot('radio_food', 'Guard Rations', 'supply', -50, -15, [
      { id: 'canned_food', qty: 2 },
      { id: 'water_bottle', qty: 1 },
      { id: 'bandage', qty: 2 }
    ]);
  }

  _buildShelter() {
    const corrMat = new THREE.MeshStandardMaterial({ map: this.texLib.get('corrugated', 4, 1), roughness: 0.78, metalness: 0.45 });
    const concreteMat = new THREE.MeshStandardMaterial({ map: this.texLib.get('concreteDark', 4, 4), roughness: 0.92 });
    const woodMat = new THREE.MeshStandardMaterial({ map: this.texLib.get('wood', 2, 1), roughness: 0.85 });

    // Mercy Haven Shelter footprint: x 40..84, z -2..38
    this._addFloor(62, 18, 44, 40, concreteMat, 0.035);

    // Fortified corrugated steel walls (wide West Gate opening at z: 14..26)
    this._addWall(62, -2, 44, 4.4, 0.9, corrMat); // North
    this._addWall(62, 38, 44, 4.4, 0.9, corrMat); // South
    this._addWall(84, 18, 0.9, 4.4, 40, corrMat); // East
    this._addWall(40, 6, 0.9, 4.4, 16, corrMat); // West-North
    this._addWall(40, 32, 0.9, 4.4, 12, corrMat); // West-South

    // Guard watchtower
    this._addWall(44, 2, 4.2, 5.2, 4.2, woodMat);
    this._registerLight(44, 6.2, 4, 0xffcb78, 13, 26);

    // Real Poly Haven photorealistic burn barrel stove for campfire!
    const realStove = this._placeProp('ph_barrel_stove', 58, 0, 18, 1.05, 0, null);
    const barrel = realStove || this._addMesh(
      new THREE.CylinderGeometry(0.55, 0.55, 1.0, 10),
      this._pbr('rust', 'rustMetal', 1, 1, { roughness: 0.8 }),
      58, 0.5, 18
    );
    const realBonfire = this._placeProp('bonfire', 58, 0.95, 18, 0.65, 0, null);
    this._placeProp('tent', 74, 0, 28, 2.9, -Math.PI * 0.72, [4.2, 2.5, 4.2]);
    this._placeProp('tent', 56, 0, 30, 2.9, Math.PI, [4.2, 2.5, 4.2]);
    this._placeProp('waterbottle', 66.2, 1.02, 9.7, 0.3, 0, null);
    this._placeProp('gascan', 66.8, 0, 10.6, 0.48, 0.8, null);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 0.95, 7),
      new THREE.MeshBasicMaterial({ color: 0xff8b2b })
    );
    flame.position.set(58, 1.25, 18);
    this.group.add(flame);
    const fireLight = this._registerLight(58, 2.2, 18, 0xff8e36, 20, 28, { flicker: true, phase: 1.0, speed: 11 });
    this.campfire = { flame, light: fireLight };
    this.collision.addCenterBox(58, 0.6, 18, 1.2, 1.2, 1.2);

    this.interactables.push(new Interactable({
      id: 'shelter_campfire',
      type: 'campfire',
      label: 'Rest & Warm Up by Campfire',
      x: 58,
      z: 18,
      radius: 3.2,
      mesh: barrel
    }));

    // Crafting workbench
    const bench = this._addWall(66, 10, 3.2, 1.0, 1.4, woodMat, { blocksSight: false });
    const benchGlow = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color: 0xf4a261 })
    );
    benchGlow.position.set(66, 1.65, 10);
    this.group.add(benchGlow);
    this.interactables.push(new Interactable({
      id: 'shelter_workbench',
      type: 'workbench',
      label: 'Crafting Workbench',
      x: 66,
      z: 10,
      radius: 3.2,
      mesh: bench,
      glowMesh: benchGlow
    }));

    // Real 3D Radio transceiver prop & camp tents (warm lantern glow!)
    this._placeProp('radio', -56, 1.5, -8, 0.58, 0, null);
    this._placeProp('propane', -52, 0, -10, 0.88, 0.4, null);
    this._placeProp('gascan', -59.5, 0, -9.5, 0.48, 1.2, null);
    this._addSurvivorTent(74, 7, -Math.PI * 0.4, true);
    this._registerLight(71, 2.2, 26, 0xffb854, 15, 22);
    this._registerLight(56, 2.2, 26.5, 0xffb854, 14, 22);
    this._addLoot('shelter_med', 'Mercy Medical Chest', 'medical', 74, 21, [
      { id: 'medkit', qty: 1 },
      { id: 'bandage', qty: 2 },
      { id: 'stim_shot', qty: 1 }
    ]);
    this._addLoot('shelter_ammo', 'Shelter Armory Box', 'military', 74, 18, [
      { id: 'ammo_9mm', qty: 20 },
      { id: 'ammo_shell', qty: 8 },
      { id: 'scrap_metal', qty: 4 },
      { id: 'gunpowder', qty: 4 }
    ]);

    // Survivor NPCs
    const elena = new NPC(this.scene, {
      id: 'elena',
      name: 'Elena',
      role: 'Shelter Leader',
      x: 54, z: 16, yaw: -Math.PI * 0.4,
      clothColor: 0x5c3e32, accentColor: 0xd4a373,
      hasPonytail: true, backpack: true, canFight: true, showWeapon: true, weaponId: 'rifle',
      markerColor: 0x4be6a6
    });
    const marcus = new NPC(this.scene, {
      id: 'marcus',
      name: 'Marcus',
      role: 'Gate Guard',
      x: 47, z: 15.5, yaw: -Math.PI * 0.5,
      skinColor: 0x6e4c36, clothColor: 0x2f3b40, accentColor: 0xc97b36,
      canFight: true, showWeapon: true, weaponId: 'shotgun',
      markerColor: 0x62b4e8
    });
    const rao = new NPC(this.scene, {
      id: 'rao',
      name: 'Dr. Rao',
      role: 'Former Helios Virologist',
      x: 69, z: 22, yaw: -Math.PI * 0.55,
      skinColor: 0xb08060, clothColor: 0xbcc4c9, accentColor: 0x3b8ea5,
      hasCoat: true, canFight: false,
      markerColor: 0xb57ee6
    });
    this.npcs.push(elena, marcus, rao);

    this.interactables.push(new Interactable({
      id: 'npc_elena',
      type: 'npc',
      label: 'Talk to Elena',
      x: 54, z: 16, radius: 3.3,
      onInteract: () => 'elena'
    }));
    this.interactables.push(new Interactable({
      id: 'npc_rao',
      type: 'npc',
      label: 'Talk to Dr. Rao',
      x: 69, z: 22, radius: 3.3,
      onInteract: () => 'rao'
    }));
  }

  _buildTunnel() {
    // Real Poly Haven damaged concrete Subway Tunnel!
    const tWall = this._pbr('tunnel', 'tunnelWall', 4, 1, { roughness: 0.92 });
    const tFloor = this._pbr('concrete', 'concreteDark', 2, 8, { roughness: 0.58, metalness: 0.08 });

    // Underground subway/service tunnel x: -42..-30, z: -62..-24
    this._addFloor(-36, -43, 12, 38, tFloor, 0.03);
    this.collision.addIndoorZone(-42, -62, -30, -24, 'Subway Tunnel');

    this._addWall(-42.5, -43, 1.0, 5.4, 38, tWall); // West tunnel wall
    this._addWall(-29.5, -43, 1.0, 5.4, 38, tWall); // East tunnel wall
    this._addMesh(new THREE.BoxGeometry(14, 0.8, 38), tWall, -36, 5.4, -43, { castShadow: false });

    // Flickering amber tunnel bulkhead lights
    for (let z = -30; z >= -56; z -= 13) {
      this._registerLight(-36, 4.4, z, 0xff9b4a, 11, 18, { flicker: true, phase: z * 0.2, speed: 6 + Math.random() * 5 });
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.28), new THREE.MeshBasicMaterial({ color: 0xffa654 }));
      bulb.position.set(-36, 4.88, z);
      this.group.add(bulb);
    }

    // Tunnel loot & blood trail
    this._addBloodDecal(-36, -42, 2.2);
    this._addLoot('tunnel_bag', 'Maintenance Satchel', 'supply', -40, -48, [
      { id: 'battery', qty: 1 },
      { id: 'ammo_shell', qty: 6 },
      { id: 'scrap_metal', qty: 3 }
    ]);
  }

  _buildBioLab() {
    const floorMat = new THREE.MeshStandardMaterial({ map: this.texLib.get('labFloor', 6, 4), roughness: 0.55, metalness: 0.15 });
    const wallMat = new THREE.MeshStandardMaterial({ map: this.texLib.get('labWall', 2, 1), roughness: 0.65 });
    const ceilMat = new THREE.MeshStandardMaterial({ color: 0x222830, roughness: 0.9 });
    const doorMat = new THREE.MeshStandardMaterial({ map: this.texLib.get('hazard'), roughness: 0.55 });

    // Helios Bio-Lab footprint: x -76..-26, z -94..-62
    this._addFloor(-51, -78, 50, 32, floorMat, 0.04);
    this.collision.addIndoorZone(-76, -94, -26, -62, 'Helios Bio-Lab');
    this._addMesh(new THREE.BoxGeometry(50.5, 0.5, 32.5), ceilMat, -51, 6.2, -78, { castShadow: false });

    // Walls with south tunnel entrance (x: -41..-31) and east approach exit (z: -68..-60 open at east)
    this._addWall(-51, -94, 50, 6.2, 0.8, wallMat); // North
    this._addWall(-76, -78, 0.8, 6.2, 32, wallMat); // West
    this._addWall(-58.5, -62, 35, 6.2, 0.8, wallMat); // South-West
    this._addWall(-28.5, -62, 5, 6.2, 0.8, wallMat); // South-East
    // East wall with doorway at z: -69..-62 (gap for road)
    this._addWall(-26, -82.5, 0.8, 6.2, 23, wallMat);

    // Locked lab entry door on tunnel side
    this._addDoor('lab_door', 'Helios Containment Door', -36, -62, 9.6, 4.2, 0.55, doorMat, {
      locked: false // Opens smoothly for exploration; story locks feel fair
    });

    // Bio-containment glass pods
    const podMat = new THREE.MeshStandardMaterial({ color: 0x3ec2d6, transparent: true, opacity: 0.42, roughness: 0.15, metalness: 0.2 });
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x2a313a, roughness: 0.6, metalness: 0.6 });
    [[-58, -72], [-58, -84], [-46, -72], [-46, -84]].forEach(([px, pz], i) => {
      this._addMesh(new THREE.CylinderGeometry(1.15, 1.25, 0.55, 14), baseMat, px, 0.28, pz);
      if (i !== 2) {
        this._addMesh(new THREE.CylinderGeometry(1.0, 1.0, 3.6, 14), podMat, px, 2.35, pz);
        this._registerLight(px, 2.4, pz, i === 1 ? 0xff4a6a : 0x3ec2d6, 7, 12);
      }
      this._addMesh(new THREE.CylinderGeometry(1.15, 1.15, 0.45, 14), baseMat, px, 4.35, pz);
      this.collision.addCenterBox(px, 2.0, pz, 2.3, 4.0, 2.3);
    });

    // Red emergency strobing light
    this._registerLight(-51, 5.2, -78, 0xff2a2a, 12, 26, { beacon: true, phase: 1.5 });

    // Main Research Terminal (Mission 5)
    const termMesh = this._addWall(-68, -78, 2.4, 1.8, 3.6, new THREE.MeshStandardMaterial({ color: 0x2a323b, roughness: 0.45, metalness: 0.7 }));
    const termScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.78, 2.2),
      new THREE.MeshBasicMaterial({ color: 0x5de0c8 })
    );
    termScreen.position.set(-66.72, 1.35, -78);
    this.group.add(termScreen);
    const termGlow = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({ color: 0xb57ee6 })
    );
    termGlow.position.set(-66.2, 2.4, -78);
    this.group.add(termGlow);

    this.interactables.push(new Interactable({
      id: 'lab_terminal',
      type: 'terminal',
      label: 'Helios Project Vesper Terminal',
      x: -65.5,
      z: -78,
      radius: 3.5,
      mesh: termMesh,
      glowMesh: termGlow
    }));

    this._addNote('note_lab', 'Dr. Rao Lab Log — Subject M', 'lab_note', -52, -78);
    this._addLoot('lab_supply', 'Bio-Hazard Locker', 'medical', -70, -88, [
      { id: 'medkit', qty: 2 },
      { id: 'stim_shot', qty: 2 },
      { id: 'ammo_556', qty: 24 }
    ]);
  }

  _buildShoppingDistrict() {
    // Shopping District plaza between Hospital & Dead City Centre (x -36..-12, z 32..54)
    const plazaFloor = this._pbr('concrete', 'concrete', 5, 5, { roughness: 0.85 });
    const shopWall = this._pbr('brick', 'brick', 2, 1, { roughness: 0.9 });
    this._addFloor(-24, 42, 22, 20, plazaFloor, 0.035);
    this._placeProp('building2', -28, 0, 38, 12.5, Math.PI / 2, [10, 12, 10]);
    this._addWall(-24, 49, 10, 4.2, 0.6, shopWall);
    this._addMesh(new THREE.BoxGeometry(10.5, 0.25, 3.2), new THREE.MeshStandardMaterial({ color: 0x7c342b, roughness: 0.8 }), -24, 3.6, 47.2);
    this._placeProp('trashcan', -18, 0, 48, 1.05, 0.4, null);
    this._placeProp('ph_trashbag', -19.5, 0, 48.2, 0.62, 1.1, null);
    this._placeProp('bookshelf', -25, 0, 48.3, 1.9, 0, null);
    this._addLoot('shop_supply_1', 'Storefront Supply Box', 'supply', -21, 46.5, [
      { id: 'canned_food', qty: 2 },
      { id: 'water_bottle', qty: 1 },
      { id: 'cloth', qty: 3 }
    ]);
  }

  _buildParkingArea() {
    // Parking Area east of Dead City Centre (x 12..36, z 30..54)
    const lotFloor = this._pbr('asphalt', 'asphalt', 6, 6, { roughness: 0.48, metalness: 0.1 });
    this._addFloor(24, 42, 24, 24, lotFloor, 0.032);
    // Parking bay markings
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xc2b688, transparent: true, opacity: 0.45 });
    for (let z = 34; z <= 50; z += 5.2) {
      this._addFloor(19, z, 0.22, 4.2, lineMat, 0.045);
      this._addFloor(29, z, 0.22, 4.2, lineMat, 0.045);
    }
    this._placeProp('ph_covered_car', 19, 0, 38, 1.55, 0.1, [2.1, 1.5, 4.2]);
    this._addCar(29, 44, -0.14, 0x5c3632, false);
    this._placeProp('ph_barrel', 32, 0, 35, 0.92, 0, [0.7, 1.0, 0.7]);
    this._placeProp('ph_trashbag', 15.5, 0, 49, 0.65, 0.8, null);
    this._placeProp('sign_stop', 12.5, 0, 52, 2.6, Math.PI * 0.5, null);
    this._addLoot('parking_trunk', 'Abandoned Trunk Crate', 'military', 22, 36, [
      { id: 'ammo_9mm', qty: 12 },
      { id: 'scrap_metal', qty: 4 },
      { id: 'gunpowder', qty: 3 }
    ]);
  }

  _buildPoliceStation() {
    // Fortified Police Precinct (x 44..74, z 50..76)
    const floorMat = this._pbr('tile', 'concreteDark', 5, 5, { roughness: 0.45 });
    const wallMat = this._pbr('plaster', 'concrete', 3, 1, { roughness: 0.82, color: 0x9aa9b8 });
    this._addFloor(59, 63, 30, 26, floorMat, 0.04);
    this.collision.addIndoorZone(44, 50, 74, 76, 'Police Station');
    this._addMesh(new THREE.BoxGeometry(30.6, 0.45, 26.6), this._pbr('concrete', 'concreteDark', 4, 4), 59, 6.0, 63, { castShadow: false });

    // Exterior walls with wide West entrance (z: 59..65)
    this._addWall(59, 50, 30, 6.0, 0.8, wallMat);
    this._addWall(59, 76, 30, 6.0, 0.8, wallMat);
    this._addWall(74, 63, 0.8, 6.0, 26, wallMat);
    this._addWall(44, 54.5, 0.8, 6.0, 9, wallMat);
    this._addWall(44, 70.5, 0.8, 6.0, 11, wallMat);

    // Blue police precinct sign & emergency light
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, 4.4), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
    sign.position.set(43.4, 4.4, 62);
    this.group.add(sign);
    this._registerLight(49, 4.5, 62, 0x6ea8ff, 14, 22);

    // Props & cell bars
    this._placeProp('chair', 54, 0, 56, 0.92, 0.4, null);
    this._placeProp('bookshelf', 68, 0, 52, 2.0, 0, [1.6, 2.0, 0.6]);
    this._placeProp('ph_barrel', 71, 0, 72, 0.92, 0, null);
    this._addWall(64, 67, 0.2, 3.8, 8.0, this._pbr('rust', 'rustMetal'), { blocksSight: false });
    this._addLoot('police_armory', 'Precinct Armory Case', 'military', 70, 60, [
      { id: 'ammo_shell', qty: 10 },
      { id: 'ammo_9mm', qty: 24 },
      { id: 'medkit', qty: 1 },
      { id: 'repair_kit', qty: 1 }
    ]);
  }

  _buildCheckpoint() {
    const tWallMat = this._pbr('concrete', 'concrete', 2, 1, { roughness: 0.9 });
    const hazardMat = new THREE.MeshStandardMaterial({ map: this.texLib.get('hazard', 3, 1), roughness: 0.65 });
    const metalMat = this._pbr('rust', 'rustMetal', 1, 1, { roughness: 0.6, metalness: 0.6 });

    // Concrete checkpoint pad
    this._addFloor(0, -37, 42, 24, this._pbr('concrete', 'concreteDark', 4, 2), 0.036);

    // Concrete T-walls flanking avenue
    this._addWall(-14, -27, 12, 3.2, 1.2, tWallMat);
    this._addWall(14, -27, 12, 3.2, 1.2, tWallMat);
    this._addWall(-18, -46, 18, 3.6, 1.2, tWallMat);
    this._addWall(18, -46, 18, 3.6, 1.2, tWallMat);

    // Blast gate
    this._addDoor('checkpoint_gate', 'Quarantine Blast Gate', 0, -46, 17.2, 4.4, 0.9, hazardMat, {
      locked: false
    });

    // Real 3D Armored Military Tank!
    const realTank = this._placeProp('tank', -10, 0, -38, 2.8, 0.3, [3.6, 2.6, 6.2]);
    if (!realTank) this._addCar(-10, -38, 0.3, 0x454d3b, false);
    this._placeProp('ph_barrel', 15, 0, -30, 0.92, 0, [0.7, 1.0, 0.7]);
    this._placeProp('propane', -15, 0, -30, 0.85, 0.5, null);

    // Floodlight poles
    this._addStreetlamp(-11, -30, 0xdfe9ff, 14, false);
    this._addStreetlamp(11, -43, 0xdfe9ff, 14, true);

    // Overhead gantry frame
    this._addWall(-9, -46, 1.0, 6.2, 1.0, metalMat);
    this._addWall(9, -46, 1.0, 6.2, 1.0, metalMat);
    this._addMesh(new THREE.BoxGeometry(19, 1.0, 1.2), hazardMat, 0, 6.2, -46);

    // Rifle pickup & military crate
    this._addWeaponPickup('pickup_rifle', 'MK-18 Carbine Rifle', 'rifle', 24, 12, -33, 0xa8e65c);
    this._addLoot('cp_ammo_1', 'Military Munitions Crate', 'military', 14, -36, [
      { id: 'ammo_556', qty: 36 },
      { id: 'ammo_shell', qty: 8 },
      { id: 'medkit', qty: 1 }
    ]);
    this._addLoot('cp_ammo_2', 'Checkpoint Supply Box', 'military', -14, -34, [
      { id: 'ammo_9mm', qty: 24 },
      { id: 'repair_kit', qty: 1 },
      { id: 'stim_shot', qty: 1 }
    ]);
  }

  _buildSector9() {
    const wallMat = new THREE.MeshStandardMaterial({ map: this.texLib.get('concreteDark', 4, 2), roughness: 0.85 });
    const heliMat = new THREE.MeshStandardMaterial({ map: this.texLib.get('helipad'), roughness: 0.88 });
    const vaultMat = new THREE.MeshStandardMaterial({ map: this.texLib.get('hazard', 2, 1), roughness: 0.45, metalness: 0.55 });
    const labWall = new THREE.MeshStandardMaterial({ map: this.texLib.get('labWall', 2, 1), roughness: 0.65 });

    // Sector 9 complex: x 34..88, z -94..-48
    this._addFloor(61, -71, 54, 46, new THREE.MeshStandardMaterial({ map: this.texLib.get('asphalt', 5, 5), roughness: 0.92 }), 0.036);
    // Helipad in courtyard
    this._addFloor(52, -64, 18, 18, heliMat, 0.055);

    // High perimeter walls (wide breach opening on west at z: -70..-58)
    this._addWall(61, -94, 54, 6.2, 1.4, wallMat); // North
    this._addWall(61, -48, 54, 6.2, 1.4, wallMat); // South
    this._addWall(88, -71, 1.4, 6.2, 46, wallMat); // East
    this._addWall(34, -82, 1.4, 6.2, 24, wallMat); // West-North
    this._addWall(34, -53, 1.4, 6.2, 10, wallMat); // West-South

    // Inner Quarantine Vault holding Mira (x: 70..86, z: -88..-72)
    this._addFloor(78, -80, 16, 16, new THREE.MeshStandardMaterial({ map: this.texLib.get('labFloor', 2, 2), roughness: 0.5 }), 0.06);
    this._addWall(78, -88, 16, 5.2, 0.8, labWall);
    this._addWall(78, -72, 16, 5.2, 0.8, labWall);
    this._addWall(70, -85, 0.8, 5.2, 6, labWall);
    this._addWall(70, -75, 0.8, 5.2, 6, labWall);
    this._addMesh(new THREE.BoxGeometry(16.4, 0.4, 16.4), new THREE.MeshStandardMaterial({ color: 0x262c34 }), 78, 5.2, -80, { castShadow: false });

    this._addDoor('sector9_vault_door', 'Sector 9 Quarantine Vault', 70, -80, 0.75, 4.4, 4.6, vaultMat, {
      locked: false
    });

    // Dramatic floodlights
    this._addStreetlamp(42, -56, 0xffe4b8, 16, false);
    this._addStreetlamp(64, -56, 0xffd0c0, 15, true);
    this._registerLight(78, 3.8, -80, 0x5de0c8, 15, 22);

    // Final supply drop before boss
    this._addLoot('s9_cache', 'Black-Ops Drop Crate', 'military', 40, -74, [
      { id: 'medkit', qty: 2 },
      { id: 'ammo_556', qty: 48 },
      { id: 'ammo_shell', qty: 12 },
      { id: 'stim_shot', qty: 2 }
    ]);

    // Mira inside the vault!
    const mira = new NPC(this.scene, {
      id: 'mira',
      name: 'Mira',
      role: "Aryan's Younger Sister",
      x: 78.5, z: -80, yaw: -Math.PI / 2,
      skinColor: 0xc99675, clothColor: 0x3b6e8c, pantsColor: 0x222830,
      accentColor: 0xf4a261, hasPonytail: true, scale: 0.88,
      markerColor: 0x5de0c8
    });
    this.npcs.push(mira);

    this.interactables.push(new Interactable({
      id: 'npc_mira',
      type: 'vault',
      label: 'Reach Mira',
      x: 78.5, z: -80, radius: 4.0,
      onInteract: () => 'mira'
    }));
  }

  _spawnWorldZombies() {
    const spawns = [
      // Dead City Streets, Shopping District, Parking Area, Police Station
      ['normal', -22, 58],
      ['normal', -24, 44],
      ['runner', 24, 40],
      ['normal', 52, 62],
      ['normal', 62, 66],
      ['normal', -8, 48],
      ['normal', 5, 40],
      ['normal', -6, 26],
      ['runner', 8, 22],
      ['normal', -16, 16],
      ['normal', 16, 20],
      ['normal', 2, 0],
      ['screamer', -4, -10],
      ['runner', 12, -16],
      ['normal', -36, 44],
      ['normal', -42, 30],

      // Radio Outpost outskirts
      ['normal', -50, 2],
      ['runner', -60, -14],
      ['normal', -70, -4],

      // Underground Tunnel ambush
      ['normal', -36, -34],
      ['runner', -34, -46],
      ['normal', -38, -54],

      // Helios Bio-Lab
      ['normal', -42, -74],
      ['runner', -56, -68],
      ['tank', -52, -84],
      ['screamer', -64, -70],

      // Military Checkpoint + Special Infected mini-boss
      ['normal', -6, -32],
      ['runner', 8, -32],
      ['special_warden', 0, -41, { name: 'The Warden', tag: 'warden' }],

      // Sector 9 Research Facility + Final Boss
      ['runner', 44, -68],
      ['normal', 48, -58],
      ['screamer', 58, -56],
      ['tank', 56, -74],
      ['special_apex', 62, -70, { name: 'Specimen Apex', tag: 'apex' }]
    ];

    for (const [type, x, z, opts] of spawns) {
      this.zombies.push(new Zombie(this.scene, type, x, z, opts || {}));
    }
  }

  dispose() {
    this.scene.remove(this.group);
    this.npcs.forEach((n) => n.dispose());
    this.zombies.forEach((z) => z.dispose());
  }
}
