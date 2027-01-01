import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

const BASE = './assets';

export const MODEL_MANIFEST = {
  // Rigged characters
  aryan: `${BASE}/characters/aryan_soldier.glb`,
  elena: `${BASE}/characters/npc_elena.glb`,
  mira: `${BASE}/characters/npc_mira.glb`,
  marcus: `${BASE}/characters/npc_marcus.glb`,
  rao: `${BASE}/characters/npc_rao.glb`,

  // Rigged zombies (CC0 modular humanoids re-textured as infected)
  zombie_normal: `${BASE}/zombies/zombie_normal.glb`,
  zombie_runner: `${BASE}/zombies/zombie_runner.glb`,
  zombie_worker: `${BASE}/zombies/zombie_worker.glb`,
  zombie_armored: `${BASE}/characters/npc_marcus.glb`,

  // Real 3D Weapons
  w_knife: `${BASE}/weapons/knife.glb`,
  w_pistol: `${BASE}/weapons/pistol.glb`,
  w_shotgun: `${BASE}/weapons/shotgun.glb`,
  w_rifle: `${BASE}/weapons/rifle.glb`,
  w_axe: `${BASE}/weapons/axe.glb`,

  // Real 3D Environment & Survival Props
  backpack: `${BASE}/environments/backpack.glb`,
  firstaid: `${BASE}/environments/firstaid.glb`,
  radio: `${BASE}/environments/radio.glb`,
  tent: `${BASE}/environments/tent.glb`,
  bonfire: `${BASE}/environments/bonfire.glb`,
  propane: `${BASE}/environments/propane.glb`,
  gascan: `${BASE}/environments/gascan.glb`,
  trashcan: `${BASE}/environments/trashcan.glb`,
  waterbottle: `${BASE}/environments/waterbottle.glb`,
  streetlight: `${BASE}/environments/streetlight.glb`,
  sign_stop: `${BASE}/environments/sign_stop.glb`,
  pine1: `${BASE}/environments/pine1.glb`,
  pine2: `${BASE}/environments/pine2.glb`,
  bush1: `${BASE}/environments/bush1.glb`,
  dead_tree: `${BASE}/environments/dead_tree.glb`,
  tank: `${BASE}/environments/tank.glb`,
  building1: `${BASE}/environments/building1.glb`,
  building2: `${BASE}/environments/building2.glb`,
  building3: `${BASE}/environments/building3.glb`,
  bed: `${BASE}/environments/bed.glb`,
  bookshelf: `${BASE}/environments/bookshelf.glb`,
  chair: `${BASE}/environments/chair.glb`,

  // Photorealistic Poly Haven CC0 glTF hero props
  ph_crate_mil: `${BASE}/models_ph/crate_military/model.gltf`,
  ph_barrel_stove: `${BASE}/models_ph/barrel_stove/model.gltf`,
  ph_tool_cart: `${BASE}/models_ph/tool_cart/model.gltf`,
  ph_covered_car: `${BASE}/models_ph/covered_car/model.gltf`,
  ph_trashbag: `${BASE}/models_ph/trashbag/model.gltf`,
  ph_barrel: `${BASE}/models_ph/barrel_03/model.gltf`
};

export const PBR_SETS = ['asphalt', 'concrete', 'plaster', 'brick', 'rust', 'wood', 'tile', 'tunnel'];

export class AssetManager {
  constructor() {
    this.gltfLoader = new GLTFLoader();
    this.texLoader = new THREE.TextureLoader();
    this.rgbeLoader = new RGBELoader();
    this.models = new Map();
    this.textures = new Map();
    this.pbrCache = new Map();
    this.envTexture = null;
    this.loadedCount = 0;
    this.failedAssets = [];
  }

  async loadAll(renderer, onProgress = null) {
    const pbrTasks = PBR_SETS.length;
    const modelEntries = Object.entries(MODEL_MANIFEST);
    const total = modelEntries.length + pbrTasks + 1;
    let done = 0;

    const tick = (label) => {
      done++;
      this.loadedCount = done;
      if (onProgress) onProgress(done / total, label);
    };

    // 1. Overcast HDRI environment map for photorealistic reflections & ambient fill
    try {
      const hdr = await this.rgbeLoader.loadAsync(`${BASE}/textures/env_overcast.hdr`);
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      this.envTexture = pmrem.fromEquirectangular(hdr).texture;
      hdr.dispose();
      pmrem.dispose();
    } catch (e) {
      this.failedAssets.push('env_overcast.hdr');
      console.warn('HDRI load fallback:', e?.message);
    }
    tick('Loaded overcast HDRI sky lighting...');

    // 2. Load Poly Haven 1K PBR Texture sets in parallel
    await Promise.all(PBR_SETS.map(async (name) => {
      try {
        const [diff, nor, rough] = await Promise.all([
          this.texLoader.loadAsync(`${BASE}/textures/${name}_diff.jpg`),
          this.texLoader.loadAsync(`${BASE}/textures/${name}_nor.jpg`).catch(() => null),
          this.texLoader.loadAsync(`${BASE}/textures/${name}_rough.jpg`).catch(() => null)
        ]);
        diff.colorSpace = THREE.SRGBColorSpace;
        [diff, nor, rough].forEach((t) => {
          if (!t) return;
          t.wrapS = THREE.RepeatWrapping;
          t.wrapT = THREE.RepeatWrapping;
          t.anisotropy = 4;
        });
        this.textures.set(name, { diff, nor, rough });
      } catch (e) {
        this.failedAssets.push(`pbr:${name}`);
      }
      tick(`Loaded ${name} PBR maps...`);
    }));

    // 3. Load GLB/GLTF models with bounded concurrency for crisp progress updates
    const batchSize = 6;
    for (let i = 0; i < modelEntries.length; i += batchSize) {
      const batch = modelEntries.slice(i, i + batchSize);
      await Promise.all(batch.map(async ([key, url]) => {
        try {
          const gltf = await this.gltfLoader.loadAsync(url);
          this.models.set(key, gltf);
        } catch (e) {
          this.failedAssets.push(key);
          console.warn(`Optional asset failed (${key}):`, e?.message);
        }
        tick(`Loaded 3D asset: ${key}`);
      }));
    }

    return {
      models: this.models.size,
      pbrSets: this.textures.size,
      failed: this.failedAssets
    };
  }

  hasModel(key) {
    return this.models.has(key);
  }

  getAnimations(key) {
    return this.models.get(key)?.animations || [];
  }

  cloneProp(key, targetHeight = null, castShadow = true) {
    const gltf = this.models.get(key);
    if (!gltf) return null;
    const clone = gltf.scene.clone(true);
    clone.traverse((c) => {
      if (c.isMesh) {
        c.castShadow = castShadow;
        c.receiveShadow = true;
      }
    });
    if (targetHeight) this.normalizeObject(clone, targetHeight);
    return clone;
  }

  cloneCharacter(key, targetHeight = 1.78) {
    const gltf = this.models.get(key);
    if (!gltf) return null;
    const clone = SkeletonUtils.clone(gltf.scene);
    clone.traverse((c) => {
      if (c.isMesh || c.isSkinnedMesh) {
        c.castShadow = true;
        c.receiveShadow = true;
        // Clone materials per character so hit-flashes & zombie tints don't mutate shared textures
        if (c.material) {
          c.material = Array.isArray(c.material)
            ? c.material.map((m) => m.clone())
            : c.material.clone();
        }
      }
    });
    this.normalizeObject(clone, targetHeight);
    return { root: clone, animations: gltf.animations || [] };
  }

  normalizeObject(obj, targetHeight) {
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    const size = new THREE.Vector3();
    box.getSize(size);
    if (size.y > 0.001) {
      const scale = targetHeight / size.y;
      obj.scale.multiplyScalar(scale);
      obj.updateMatrixWorld(true);
    }
    const box2 = new THREE.Box3().setFromObject(obj);
    const center = new THREE.Vector3();
    box2.getCenter(center);
    obj.position.x -= center.x;
    obj.position.z -= center.z;
    obj.position.y -= box2.min.y;
  }

  findBone(root, patterns) {
    let found = null;
    root.traverse((obj) => {
      if (found || !obj.isBone) return;
      const n = (obj.name || '').toLowerCase();
      if (patterns.some((p) => n.includes(p))) found = obj;
    });
    return found;
  }

  makePBRMaterial(name, repeatX = 1, repeatY = 1, extras = {}) {
    const set = this.textures.get(name);
    if (!set) {
      return new THREE.MeshStandardMaterial({ color: extras.color ?? 0x606568, roughness: extras.roughness ?? 0.85 });
    }
    const cacheKey = `${name}:${repeatX}:${repeatY}:${JSON.stringify(extras)}`;
    if (this.pbrCache.has(cacheKey)) return this.pbrCache.get(cacheKey);

    const cloneTex = (t) => {
      if (!t) return null;
      const c = t.clone();
      c.needsUpdate = true;
      c.wrapS = THREE.RepeatWrapping;
      c.wrapT = THREE.RepeatWrapping;
      c.repeat.set(repeatX, repeatY);
      return c;
    };

    const mat = new THREE.MeshStandardMaterial({
      map: cloneTex(set.diff),
      normalMap: cloneTex(set.nor),
      normalScale: new THREE.Vector2(extras.normalScale ?? 1.0, extras.normalScale ?? 1.0),
      roughnessMap: cloneTex(set.rough),
      roughness: extras.roughness ?? 0.92,
      metalness: extras.metalness ?? 0.05,
      color: extras.color ?? 0xffffff
    });
    this.pbrCache.set(cacheKey, mat);
    return mat;
  }

  tintZombieCharacter(root, spec) {
    const skinTint = new THREE.Color(spec.skinColor).lerp(new THREE.Color(0x566454), 0.45);
    const clothTint = new THREE.Color(spec.clothColor).lerp(new THREE.Color(0x3a2f2c), 0.3);
    root.traverse((c) => {
      if (!c.isMesh && !c.isSkinnedMesh) return;
      const mats = Array.isArray(c.material) ? c.material : [c.material];
      mats.forEach((m) => {
        if (!m || !m.color) return;
        const mn = (m.name || '').toLowerCase();
        if (mn.includes('skin') || mn.includes('face') || mn.includes('head')) {
          m.color.multiply(skinTint);
        } else {
          m.color.multiply(clothTint).offsetHSL(0, -0.15, -0.08);
        }
        m.roughness = Math.min(1, (m.roughness ?? 0.7) + 0.18);
      });
    });
  }

  dispose() {
    this.envTexture?.dispose();
    for (const set of this.textures.values()) {
      set.diff?.dispose();
      set.nor?.dispose();
      set.rough?.dispose();
    }
    for (const mat of this.pbrCache.values()) {
      mat.dispose();
    }
    this.models.clear();
    this.textures.clear();
    this.pbrCache.clear();
  }
}
