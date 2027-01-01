import * as THREE from 'three';
import { QUALITY_PRESETS, ZONES } from '../config/constants.js';
import { AudioManager } from '../audio/AudioManager.js';
import { TextureLibrary } from '../utils/textures.js';
import { AssetManager } from '../core/AssetManager.js';
import { dist2D, lerp } from '../utils/math.js';
import { CollisionSystem } from '../world/CollisionSystem.js';
import { WorldBuilder } from '../world/WorldBuilder.js';
import { InventorySystem } from '../systems/InventorySystem.js';
import { CraftingSystem } from '../systems/CraftingSystem.js';
import { CombatSystem } from '../systems/CombatSystem.js';
import { Player } from '../entities/Player.js';
import { ENVIRONMENTAL_NOTES } from '../story/StoryData.js';
import { MissionManager } from '../story/MissionManager.js';
import { SaveManager } from './SaveManager.js';
import { InputManager } from './InputManager.js';
import { ParticleSystem } from './ParticleSystem.js';
import { UIManager } from '../ui/UIManager.js';

export class Game {
  constructor(canvas, uiRoot) {
    this.canvas = canvas;
    this.uiRoot = uiRoot;
    this.saveManager = new SaveManager();
    this.settings = this.saveManager.loadSettings();
    this.audio = new AudioManager();
    this.audio.setSettings(this.settings);
    this.input = new InputManager(canvas);
    this.texLib = new TextureLibrary();
    this.assets = new AssetManager();
    this.collision = new CollisionSystem();
    this.chunkProps = [];

    this.state = 'loading'; // loading | menu | playing | paused | inventory | note | choice | gameover | ending
    this.elapsedTime = 0;
    this.playTime = 0;
    this.worldHour = 7.6; // Misty overcast golden-sage morning (ref1 & ref4), cycles to teal night (ref3)!
    this.autoSaveTimer = 0;
    this.currentFps = 60;
    this._fpsFrames = 0;
    this._fpsAccum = 0;

    // Cutscene queue
    this.activeCutscene = null;
    this.cutsceneCb = null;

    this.nearestInteractable = null;
    this.interactables = [];
    this.npcs = [];
    this.zombies = [];
    this.flickerLights = [];
    this.beacons = [];
    this.worldLights = [];
    this.lightPool = [];
    this.campfire = null;

    this._initRendererAndScene();
    this.inventory = new InventorySystem();
    this.player = new Player(this.scene, this.inventory, this.audio);
    this.crafting = new CraftingSystem(this.inventory, this.player);
    this.particles = new ParticleSystem(this.scene, 240);
    this.missions = new MissionManager(this);
    this.ui = new UIManager(uiRoot, this);

    this.rafId = null;
    this.lastTime = 0;
    this._onResize = this._onResize.bind(this);
    window.addEventListener('resize', this._onResize);
  }

  _initRendererAndScene() {
    const preset = QUALITY_PRESETS[this.settings.quality] || QUALITY_PRESETS.medium;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: preset.antialias,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = preset.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x6b7c7e);
    this.scene.fog = new THREE.FogExp2(0x6b7c7e, 0.0115);

    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.15, preset.viewDistance);

    // Three-point + hemisphere atmospheric survival lighting
    this.hemiLight = new THREE.HemisphereLight(0x88a2bd, 0x262922, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xbcd1eb, 1.35);
    this.sunLight.position.set(42, 68, 36);
    this.sunLight.castShadow = preset.shadows;
    this.sunLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 210;
    const d = 62;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0x5d7a8c, 0.45);
    this.fillLight.position.set(-48, 22, -30);
    this.scene.add(this.fillLight);

    // Pooled GPU PointLights (max 6 active nearest lights for fast shaders on all GPUs/mobiles!)
    this.lightPool = [];
    for (let i = 0; i < 6; i++) {
      const pl = new THREE.PointLight(0xffffff, 0, 22, 1.4);
      pl.castShadow = false;
      this.scene.add(pl);
      this.lightPool.push(pl);
    }
  }

  async init() {
    this.ui.setLoading(0.08, 'Loading real 3D models, PBR maps & HDRI sky...');
    const loaded = await this.assets.loadAll(this.renderer, (pct, label) => {
      this.ui.setLoading(0.08 + pct * 0.72, label);
    });
    if (this.assets.envTexture) {
      this.scene.environment = this.assets.envTexture;
      this.scene.environmentIntensity = 0.75;
    }

    // Attach real rigged Soldier.glb + Backpack + 3D Weapons to Aryan!
    this.player.attachGLTFModel(this.assets);

    this.ui.setLoading(0.84, 'Constructing 11-zone abandoned city district...');
    this._rebuildWorld();
    await new Promise((r) => setTimeout(r, 20));

    this.ui.setLoading(0.94, 'Spawning weather, particles & infected AI...');
    const preset = QUALITY_PRESETS[this.settings.quality] || QUALITY_PRESETS.medium;
    this.particles.initWeather(preset.rainCount, preset.dustCount);
    this._wireCombat();

    console.log(`AFTER THE FALL loaded: ${loaded.models} GLB/GLTF models, ${loaded.pbrSets} PBR sets`, loaded.failed.length ? `(fallbacks: ${loaded.failed.join(', ')})` : '');
    this.ui.setLoading(1.0, 'Ready.');
    await new Promise((r) => setTimeout(r, 120));
    this.ui.hideLoading();

    this.state = 'menu';
    this.ui.showMainMenu();
    this.lastTime = performance.now();
    this._loop(this.lastTime);
  }

  _rebuildWorld() {
    if (this.worldBuilder) {
      this.worldBuilder.dispose();
    }
    this.collision.clear();
    this.worldBuilder = new WorldBuilder(this.scene, this.collision, this.texLib, this.assets);
    const res = this.worldBuilder.build();
    this.interactables = res.interactables;
    this.npcs = res.npcs;
    this.zombies = res.zombies;
    this.flickerLights = res.flickerLights;
    this.beacons = res.beacons;
    this.worldLights = res.worldLights || [];
    this.chunkProps = res.chunkProps || [];
    this.campfire = res.campfire;
  }

  _wireCombat() {
    this.combat = new CombatSystem(this.player, this.zombies, this.collision, this.particles, this.audio);
    this.combat.onNoise = (x, z, radius) => {
      for (const zm of this.zombies) {
        if (zm.alive) zm.hearSound(x, z, radius);
      }
    };
    this.combat.onHitFeedback = (isHeadshot, killed) => {
      this.ui.triggerHitMarker(isHeadshot || killed);
    };
    this.combat.onKill = (z) => {
      this.player.kills++;
      this.missions.onZombieKilled(z);
    };
  }

  _grantStarterSupplies() {
    this.inventory.clear();
    this.inventory.add('bandage', 2);
    this.inventory.add('canned_food', 1);
    this.inventory.add('water_bottle', 1);
    this.inventory.add('cloth', 2);
  }

  startNewGame() {
    this.playTime = 0;
    this.worldHour = 7.6;
    this.activeCutscene = null;
    this._rebuildWorld();
    this.player.reset();
    this._grantStarterSupplies();
    this.missions.reset();
    this._wireCombat();

    document.activeElement?.blur?.();
    this.state = 'playing';
    this.ui.showHUD();
    this.input.setGameplayActive(true);
    this.input.requestPointerLock();
    this.autoSave(false);
    this.missions.startOpeningSequence();
  }

  continueGame() {
    const data = this.saveManager.loadGame();
    if (!data) {
      this.startNewGame();
      return;
    }
    this._rebuildWorld();
    this.playTime = data.playTime ?? 0;
    this.worldHour = data.worldHour ?? 22.25;
    this.player.deserialize(data.player);
    this.inventory.deserialize(data.inventory);
    this.missions.deserialize(data.mission);
    this._wireCombat();

    // Restore looted containers & opened doors
    const usedIds = new Set(data.usedInteractables || []);
    const openDoors = new Set(data.openDoors || []);
    for (const it of this.interactables) {
      if (usedIds.has(it.id)) {
        it.used = true;
        if (it.glowMesh) it.glowMesh.visible = false;
        if (it.type === 'weapon' && it.mesh) it.mesh.visible = false;
      }
      if (it.type === 'door' && openDoors.has(it.id)) {
        it.setDoorState(true, this.collision);
      }
    }

    // Remove defeated named bosses
    for (const z of this.zombies) {
      if (z.tag === 'warden' && this.missions.wardenDefeated) {
        z.alive = false; z.mesh.visible = false;
      }
      if (z.tag === 'apex' && this.missions.apexDefeated) {
        z.alive = false; z.mesh.visible = false;
      }
    }

    document.activeElement?.blur?.();
    this.state = 'playing';
    this.activeCutscene = null;
    this.ui.showHUD();
    this.ui.showBanner('RESUMED', this.missions.getCurrentMission().title, 3.0);
    this.input.setGameplayActive(true);
    this.input.requestPointerLock();
  }

  pauseGame() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.input.setGameplayActive(false);
    this.ui.showPause();
  }

  resumeGame() {
    if (this.state !== 'paused' && this.state !== 'inventory') return;
    document.activeElement?.blur?.();
    this.state = 'playing';
    this.ui.showHUD();
    this.input.setGameplayActive(true);
    this.input.requestPointerLock();
  }

  triggerNearestInteract() {
    if (this.state !== 'playing' || this.activeCutscene) return;
    if (this.nearestInteractable) {
      this._executeInteract(this.nearestInteractable);
    }
  }

  openInventory() {
    if (this.state !== 'playing' || this.activeCutscene) return;
    this.state = 'inventory';
    this.input.setGameplayActive(false);
    this.ui.openInventory('bag');
  }

  closeInventory() {
    if (this.state !== 'inventory') return;
    this.resumeGame();
  }

  resumeGameplayInput() {
    if (this.state !== 'playing' && this.state !== 'note' && this.state !== 'choice') return;
    this.state = 'playing';
    this.input.setGameplayActive(true);
    this.input.requestPointerLock();
  }

  returnToMainMenu() {
    this.activeCutscene = null;
    this.ui.setCutsceneMode(false);
    this.state = 'menu';
    this.input.setGameplayActive(false);
    this.ui.showMainMenu();
  }

  finishCampaign(ending) {
    this.state = 'ending';
    this.input.setGameplayActive(false);
    this.audio.playMissionComplete();
    this.ui.showEnding(ending);
  }

  applySettings(newSettings) {
    this.settings = { ...this.settings, ...newSettings };
    this.saveManager.saveSettings(this.settings);
    this.audio.setSettings(this.settings);

    const preset = QUALITY_PRESETS[this.settings.quality] || QUALITY_PRESETS.medium;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio));
    this.renderer.shadowMap.enabled = preset.shadows;
    this.sunLight.castShadow = preset.shadows;
    this.camera.far = preset.viewDistance;
    this.camera.updateProjectionMatrix();
    this.particles.initWeather(preset.rainCount, preset.dustCount);
  }

  autoSave(force = false) {
    if (!force && !this.settings.autoSave) return false;
    if (this.state === 'menu' || this.state === 'loading' || !this.player.alive) return false;

    const usedInteractables = this.interactables.filter((i) => i.used).map((i) => i.id);
    const openDoors = this.interactables.filter((i) => i.type === 'door' && i.doorOpen).map((i) => i.id);
    return this.saveManager.saveGame({
      playTime: this.playTime,
      worldHour: this.worldHour,
      zoneName: this.getCurrentZoneName(),
      missionTitle: this.missions.getCurrentMission().title,
      player: this.player.serialize(),
      inventory: this.inventory.serialize(),
      mission: this.missions.serialize(),
      usedInteractables,
      openDoors
    });
  }

  queueCutscene(config, onDone = null) {
    this.activeCutscene = {
      ...config,
      t: 0,
      duration: config.duration || 5.0
    };
    this.cutsceneCb = onDone;
    this.ui.setCutsceneMode(true);
    if (config.title) {
      this.ui.showBanner(config.title, config.subtitle || '', Math.min(3.8, config.duration - 0.8));
    }
  }

  skipCutscene() {
    if (!this.activeCutscene) return;
    this.activeCutscene = null;
    this.ui.setCutsceneMode(false);
    const cb = this.cutsceneCb;
    this.cutsceneCb = null;
    if (cb) cb();
  }

  getCurrentZoneName() {
    const px = this.player.pos.x;
    const pz = this.player.pos.z;
    for (const z of ZONES) {
      if (px >= z.xMin && px <= z.xMax && pz >= z.zMin && pz <= z.zMax) {
        return z.name;
      }
    }
    return 'Quarantine Outskirts';
  }

  _updateLighting(dt) {
    if (this.settings.dayNightEnabled && (this.state === 'playing' || this.state === 'menu')) {
      this.worldHour = (this.worldHour + dt * 0.035) % 24;
    }
    // 0 = teal twilight night (ref3), 1 = hazy overcast green-gold morning (ref1 & ref4!)
    const sunAngle = ((this.worldHour - 6) / 24) * Math.PI * 2;
    const dayFactor = Math.max(0, Math.sin(sunAngle));

    const nightSky = new THREE.Color(0x162d38); // Moody teal-blue fog (ref3.jpg!)
    const daySky = new THREE.Color(0x7c8e8a);   // Hazy sage-gold overcast sky (ref1 & ref4!)
    const sky = nightSky.clone().lerp(daySky, dayFactor * 0.92);
    this.scene.background.copy(sky);
    this.scene.fog.color.copy(sky);
    this.scene.fog.density = lerp(0.0155, 0.0098, dayFactor);

    this.hemiLight.intensity = lerp(0.95, 1.55, dayFactor);
    this.hemiLight.color.setHex(dayFactor > 0.3 ? 0xcad6d0 : 0x5c96a8);
    this.hemiLight.groundColor.setHex(dayFactor > 0.3 ? 0x3b4534 : 0x1b2626);
    this.sunLight.intensity = lerp(1.0, 2.25, dayFactor);
    this.sunLight.color.setHex(dayFactor > 0.25 ? 0xf2ecd8 : 0x8cc0d4);
    this.sunLight.position.set(
      this.player.pos.x + Math.cos(sunAngle) * 48,
      26 + dayFactor * 48,
      this.player.pos.z + 32
    );

    // Update virtual light intensities & assign closest 6 lights to GPU pool
    for (const wl of this.worldLights) {
      wl.intensity = wl.base;
    }
    for (const fl of this.flickerLights) {
      const wave = Math.sin(this.elapsedTime * fl.speed + fl.phase) * 0.2 + Math.sin(this.elapsedTime * fl.speed * 2.3 + fl.phase) * 0.14;
      fl.intensity = Math.max(1.5, fl.base * (0.88 + wave));
    }
    for (const b of this.beacons) {
      const pulse = Math.max(0, Math.sin(this.elapsedTime * 3.2 + b.phase));
      b.intensity = b.base * (0.25 + pulse * 0.95);
      if (b.mesh) b.mesh.visible = pulse > 0.22;
    }
    if (this.worldLights.length > 0 && this.lightPool.length > 0) {
      const fx = this.state === 'menu' ? this.camera.position.x : this.player.pos.x;
      const fz = this.state === 'menu' ? this.camera.position.z : this.player.pos.z;
      const sorted = this.worldLights
        .map((wl) => ({ wl, d: (wl.x - fx) ** 2 + (wl.z - fz) ** 2 }))
        .sort((a, b) => a.d - b.d);
      for (let i = 0; i < this.lightPool.length; i++) {
        const pl = this.lightPool[i];
        const entry = sorted[i]?.wl;
        if (entry && sorted[i].d < 3600) {
          pl.position.set(entry.x, entry.y, entry.z);
          pl.color.setHex(entry.color);
          pl.intensity = entry.intensity;
          pl.distance = entry.distance;
        } else {
          pl.intensity = 0;
        }
      }
    }
    if (this.campfire && this.campfire.flame) {
      const s = 0.85 + Math.sin(this.elapsedTime * 14) * 0.16;
      this.campfire.flame.scale.set(s, 0.9 + Math.cos(this.elapsedTime * 11) * 0.2, s);
    }

    // Float & spin loot/pickup beacons
    for (const it of this.interactables) {
      if (it.glowMesh && !it.used) {
        it.glowMesh.rotation.y += dt * 2.2;
      }
    }

    return dayFactor;
  }

  _updateInteraction() {
    let best = null;
    let bestD = Infinity;
    for (const it of this.interactables) {
      if (it.used && (it.type === 'loot' || it.type === 'weapon')) continue;
      if (!it.enabled) continue;
      const d = dist2D(this.player.pos.x, this.player.pos.z, it.pos.x, it.pos.z);
      if (d <= it.radius && d < bestD) {
        best = it;
        bestD = d;
      }
    }
    this.nearestInteractable = best;

    if (best && this.input.consumeJustPressed('KeyE')) {
      this._executeInteract(best);
    }
  }

  _executeInteract(it) {
    if (it.type === 'loot') {
      if (it.used) return;
      it.used = true;
      if (it.glowMesh) it.glowMesh.visible = false;
      const names = [];
      for (const item of it.loot) {
        this.inventory.add(item.id, item.qty);
        names.push(`${item.qty}× ${item.id.replace(/_/g, ' ')}`);
      }
      this.audio.playUI('pickup');
      this.ui.notify(`Looted: ${names.join(', ')}`);
      this.missions.onLootOpened(it);
      this.autoSave();
    } else if (it.type === 'weapon') {
      if (it.used) return;
      it.used = true;
      if (it.glowMesh) it.glowMesh.visible = false;
      if (it.mesh) it.mesh.visible = false;
      const reserveBonus = { pistol: ['ammo_9mm', 12], shotgun: ['ammo_shell', 6], rifle: ['ammo_556', 24] }[it.weaponId];
      if (reserveBonus) {
        this.inventory.add(reserveBonus[0], reserveBonus[1]);
      }
      this.player.unlockWeapon(it.weaponId, it.weaponAmmo);
      this.audio.playUI('success');
      this.ui.showBanner('WEAPON ACQUIRED', it.label.toUpperCase(), 2.8);
      this.missions.onWeaponPicked(it.weaponId);
      this.autoSave();
    } else if (it.type === 'note') {
      const note = ENVIRONMENTAL_NOTES[it.noteId];
      if (note) {
        this.audio.playUI('click');
        this.state = 'note';
        this.ui.openNote(note);
        this.missions.onNoteRead(it.noteId);
      }
    } else if (it.type === 'door') {
      if (it.locked && it.requiredKey && !this.inventory.has(it.requiredKey, 1)) {
        this.audio.playUI('error');
        this.ui.notify('Door is locked. Find the required override keycard.');
        return;
      }
      it.locked = false;
      it.setDoorState(!it.doorOpen, this.collision);
      this.audio.playDoor();
      if (it.doorOpen) this.missions.onDoorOpened(it.id);
    } else if (it.type === 'radio') {
      this.missions.onRadioActivated();
    } else if (it.type === 'terminal') {
      this.missions.onLabTerminal();
    } else if (it.type === 'workbench') {
      this.state = 'inventory';
      this.input.setGameplayActive(false);
      this.ui.openInventory('craft');
    } else if (it.type === 'campfire') {
      this.player.modifyHealth(35);
      this.player.stamina = 100;
      this.audio.playUI('success');
      this.ui.notify('You rested by the fire. (+35 Health, Full Stamina)');
      this.autoSave();
    } else if (it.type === 'npc') {
      const npcId = it.onInteract?.();
      if (npcId) this.missions.onNPCTalk(npcId);
    } else if (it.type === 'vault') {
      this.missions.onMiraReached();
    }
  }

  _updateThirdPersonCamera(dt) {
    if (this.state === 'menu') {
      // Sweeping heroic view down the overgrown Dead City boulevard toward the skyline (ref1.jpg!)
      const a = Math.sin(this.elapsedTime * 0.18) * 3.8;
      this.camera.position.set(a, 3.6 + Math.sin(this.elapsedTime * 0.25) * 0.4, 54 + Math.cos(this.elapsedTime * 0.16) * 4);
      this.camera.lookAt(0, 2.6, 8);
      return;
    }

    if (this.activeCutscene) {
      const c = this.activeCutscene;
      c.t += dt;
      const u = Math.min(1, c.t / c.duration);
      const ease = u * u * (3 - 2 * u);
      this.camera.position.set(
        lerp(c.camStart.x, c.camEnd.x, ease),
        lerp(c.camStart.y, c.camEnd.y, ease),
        lerp(c.camStart.z, c.camEnd.z, ease)
      );
      this.camera.lookAt(c.lookAt.x, c.lookAt.y, c.lookAt.z);
      if (u >= 1) {
        this.activeCutscene = null;
        this.ui.setCutsceneMode(false);
        const cb = this.cutsceneCb;
        this.cutsceneCb = null;
        if (cb) cb();
      }
      return;
    }

    // Standard over-the-shoulder survival camera with wall collision pull-in
    const p = this.player;
    const yaw = p.camYaw + p.recoilYaw;
    const pitch = p.camPitch - p.recoilPitch;
    const shakeX = (Math.random() - 0.5) * this.combat.cameraShake * 0.25;
    const shakeY = (Math.random() - 0.5) * this.combat.cameraShake * 0.25;

    // Over-the-shoulder survival camera (supports Crouch drop & Settings Camera Distance!)
    const camDistBase = this.settings.cameraDistance ?? 3.6;
    const pivotY = p.crouching ? 1.24 : 1.66;
    const shoulderOffset = new THREE.Vector3(0.56, pivotY, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const pivot = new THREE.Vector3(p.pos.x + shoulderOffset.x, p.pos.y + shoulderOffset.y, p.pos.z + shoulderOffset.z);

    const desiredDist = p.isIndoors ? Math.min(3.15, camDistBase) : camDistBase;
    const camDir = new THREE.Vector3(
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch) * 0.92 + 0.14,
      Math.cos(yaw) * Math.cos(pitch)
    ).normalize();

    const hit = this.collision.raycast(pivot.x, pivot.y, pivot.z, camDir.x, camDir.y, camDir.z, desiredDist, 'bullets');
    const actualDist = hit ? Math.max(1.2, hit.distance - 0.35) : desiredDist;

    this.camera.position.copy(pivot).addScaledVector(camDir, actualDist);
    this.camera.position.x += shakeX;
    this.camera.position.y += shakeY;

    const lookDir = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    const lookTarget = pivot.clone().addScaledVector(lookDir, 22);
    this.camera.lookAt(lookTarget);
  }

  _loop(now) {
    this.rafId = requestAnimationFrame((t) => this._loop(t));
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.elapsedTime += dt;

    try {

    // FPS tracking
    this._fpsFrames++;
    this._fpsAccum += rawDt;
    if (this._fpsAccum >= 0.5) {
      this.currentFps = this._fpsFrames / this._fpsAccum;
      this._fpsFrames = 0;
      this._fpsAccum = 0;
    }

    const dayFactor = this._updateLighting(dt);

    // Skip cutscene with Space, Escape, or mouse click; close open modals cleanly with Escape
    if (this.activeCutscene && (this.input.consumeJustPressed('Space') || this.input.consumeJustPressed('Escape') || this.input.consumeJustPressed('Mouse0'))) {
      this.skipCutscene();
    } else if (this.state === 'playing' && this.input.consumeJustPressed('Escape')) {
      this.pauseGame();
    } else if (this.state === 'paused' && this.input.consumeJustPressed('Escape')) {
      this.resumeGame();
    } else if (this.state === 'note' && this.input.consumeJustPressed('Escape')) {
      this.ui.closeNote();
    } else if (this.ui.activeOverlay === 'settings' && this.input.consumeJustPressed('Escape')) {
      this.ui.closeSettings();
    } else if (this.ui.activeOverlay === 'credits' && this.input.consumeJustPressed('Escape')) {
      this.ui.showMainMenu();
    } else if (this.state === 'playing' && this.input.consumeJustPressed('Tab')) {
      this.openInventory();
    } else if (this.state === 'inventory' && (this.input.consumeJustPressed('Tab') || this.input.consumeJustPressed('Escape'))) {
      this.closeInventory();
    }

    if (this.state === 'playing' && !this.activeCutscene && this.ui.activeOverlay === 'none') {
      this.playTime += dt;

      if (!this.activeCutscene) {
        this.player.update(dt, this.input, this.collision, this.settings, dayFactor);
        this.combat.update(dt);
        this.combat.tryAttack(
          this.camera,
          this.input.isAttackHeld(),
          this.input.consumeJustPressed('Mouse0')
        );
        this._updateInteraction();
        this.missions.update(dt, this.player);
      }

      // Zombie AI with active limit from graphics quality preset
      const preset = QUALITY_PRESETS[this.settings.quality] || QUALITY_PRESETS.medium;
      let activeCount = 0;
      let chasingNearby = 0;
      const onScream = (screamer) => {
        const rad = screamer.spec.screamRadius || 38;
        this.ui.notify('A Screamer shrieked! Nearby infected are converging!');
        for (const z2 of this.zombies) {
          if (z2.alive && z2 !== screamer && dist2D(screamer.pos.x, screamer.pos.z, z2.pos.x, z2.pos.z) < rad) {
            z2.alertToTarget(this.player.pos.x, this.player.pos.z);
          }
        }
      };

      for (const z of this.zombies) {
        const d = dist2D(z.pos.x, z.pos.z, this.player.pos.x, this.player.pos.z);
        const canThink = d < 62 && activeCount < preset.maxActiveZombies;
        if (z.alive && canThink) activeCount++;
        z.update(dt, this.player, this.collision, this.zombies, this.audio, onScream, canThink && !this.activeCutscene);
        if (z.alive && z.state === 'chase' && d < 28) chasingNearby++;
      }

      // Survivor NPCs (actively defend during Mission 4!)
      for (const npc of this.npcs) {
        npc.update(dt, this.player, this.zombies, this.missions.defenseActive, this.particles, this.audio);
      }

      // Dynamic horror music tension & rain ambience
      const tension = Math.min(1, chasingNearby * 0.25 + (this.missions.defenseActive ? 0.5 : 0));
      this.audio.updateAmbience(this.player.isIndoors ? 0.1 : 0.65, tension, this.elapsedTime);

      // Death check
      if (!this.player.alive) {
        this.state = 'gameover';
        this.input.setGameplayActive(false);
        this.ui.showGameOver();
      }

      // Periodic auto-save every 30s
      this.autoSaveTimer += dt;
      if (this.autoSaveTimer >= 30) {
        this.autoSaveTimer = 0;
        this.autoSave(false);
      }
    }

    // Chunk / distance-based visibility culling for heavy 3D environment props
    const focusX = this.state === 'menu' ? this.camera.position.x : this.player.pos.x;
    const focusZ = this.state === 'menu' ? this.camera.position.z : this.player.pos.z;
    for (let i = 0; i < this.chunkProps.length; i++) {
      const cp = this.chunkProps[i];
      const dx = cp.x - focusX;
      const dz = cp.z - focusZ;
      cp.obj.visible = (dx * dx + dz * dz) <= cp.maxDist * cp.maxDist;
    }

    // Weather particles & camera
    this._updateThirdPersonCamera(dt);
    this.particles.update(dt, this.state === 'menu' ? this.camera.position : this.player.pos, this.state === 'playing' && this.player.isIndoors, this.elapsedTime);
    this.ui.updateHUD(dt, this);
    this.input.endFrame();

    this.renderer.render(this.scene, this.camera);
    } catch (err) {
      if (!this._loggedLoopErr) {
        this._loggedLoopErr = true;
        console.error('Frame loop error:', err);
      }
      this.input.endFrame();
      this.renderer.render(this.scene, this.camera);
    }
  }

  _onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  dispose() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    this.input.dispose();
    this.audio.dispose();
    this.particles.dispose();
    this.assets?.dispose();
    this.texLib.dispose();
    this.renderer.dispose();
  }
}
