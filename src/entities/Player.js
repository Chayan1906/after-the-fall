import * as THREE from 'three';
import {
  GRAVITY, PLAYER_HEIGHT, PLAYER_RADIUS, WEAPON_ORDER, WEAPONS, WORLD_HALF_SIZE
} from '../config/constants.js';
import { clamp, lerpAngle } from '../utils/math.js';
import { animateHumanRig, buildCharacterRig } from './CharacterRig.js';

export class Player {
  constructor(scene, inventory, audio) {
    this.scene = scene;
    this.inventory = inventory;
    this.audio = audio;

    this.rig = buildCharacterRig({
      isZombie: false,
      skinColor: 0xc99675,
      clothColor: 0x3a4d3f, // Olive survival field jacket
      pantsColor: 0x26292e,
      hairColor: 0x191512,
      accentColor: 0x9b4528, // Burnt rust scarf
      backpack: true
    });
    this.mesh = this.rig.root;
    scene.add(this.mesh);

    // Shoulder/chest tactical flashlight
    this.flashlight = new THREE.SpotLight(0xfff1d6, 2.8, 30, Math.PI / 5.2, 0.55, 1.35);
    this.flashlight.castShadow = false;
    this.flashlight.position.set(0.24, 1.45, 0.25);
    this.flashlightTarget = new THREE.Object3D();
    this.flashlightTarget.position.set(0.2, 1.2, 12);
    this.mesh.add(this.flashlight);
    this.mesh.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;
    this.flashlightOn = true;

    // Muzzle flash light
    this.muzzleLight = new THREE.PointLight(0xffcb78, 0, 14, 2);
    this.muzzleLight.position.set(0.32, 1.38, 0.85);
    this.mesh.add(this.muzzleLight);
    this.muzzleFlashTimer = 0;

    this.pos = new THREE.Vector3(-62, 0, 66);
    this.vel = new THREE.Vector3();
    this.yaw = Math.PI; // Facing north (-Z) toward Ward 3B doorway
    this.camYaw = 0; // Camera looks toward -Z when camYaw === 0
    this.camPitch = 0.2;
    this.isGrounded = true;

    // Survival stats
    this.health = 100;
    this.stamina = 100;
    this.hunger = 92;
    this.hydration = 90;
    this.alive = true;
    this.hurtCooldown = 0;
    this.hitFlash = 0;

    // Weapons
    this.unlockedWeapons = new Set(['bat', 'knife']);
    this.equippedWeapon = 'bat';
    this.batReinforced = false;
    this.weaponDurability = { bat: 100, knife: 100, pistol: 100, shotgun: 100, rifle: 100 };
    this.magAmmo = { pistol: 0, shotgun: 0, rifle: 0 };
    this.attackCooldown = 0;
    this.attackAnim = 0;
    this.reloadTimer = 0;
    this.reloadDuration = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;

    // Footstep timer
    this.stepTimer = 0;
    this.kills = 0;
    this.currentSpeed = 0;
    this.animTime = 0;
    this.isIndoors = true;

    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
    this._syncWeaponMesh();
  }

  reset() {
    this.pos.set(-62, 0, 66);
    this.vel.set(0, 0, 0);
    this.yaw = Math.PI;
    this.camYaw = 0;
    this.camPitch = 0.2;
    this.health = 100;
    this.stamina = 100;
    this.hunger = 92;
    this.hydration = 90;
    this.alive = true;
    this.hurtCooldown = 0;
    this.hitFlash = 0;
    this.unlockedWeapons = new Set(['bat', 'knife']);
    this.equippedWeapon = 'bat';
    this.batReinforced = false;
    this.weaponDurability = { bat: 100, knife: 100, pistol: 100, shotgun: 100, rifle: 100 };
    this.magAmmo = { pistol: 0, shotgun: 0, rifle: 0 };
    this.attackCooldown = 0;
    this.attackAnim = 0;
    this.reloadTimer = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.kills = 0;
    this.flashlightOn = true;
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
    this._syncWeaponMesh();
  }

  getEquippedWeaponDef() {
    return WEAPONS[this.equippedWeapon] || WEAPONS.bat;
  }

  unlockWeapon(id, initialAmmoInMag = 0) {
    if (!WEAPONS[id]) return false;
    const isNew = !this.unlockedWeapons.has(id);
    this.unlockedWeapons.add(id);
    if (WEAPONS[id].type === 'firearm' && initialAmmoInMag > 0) {
      this.magAmmo[id] = Math.min(WEAPONS[id].magSize, (this.magAmmo[id] || 0) + initialAmmoInMag);
    }
    if (isNew) this.equipWeapon(id);
    return isNew;
  }

  equipWeapon(id) {
    if (!this.unlockedWeapons.has(id)) return false;
    if (this.equippedWeapon === id) return false;
    this.equippedWeapon = id;
    this.reloadTimer = 0;
    this.attackCooldown = 0.16;
    this._syncWeaponMesh();
    this.audio.playUI('click');
    return true;
  }

  cycleWeapon(dir) {
    const owned = WEAPON_ORDER.filter((id) => this.unlockedWeapons.has(id));
    if (owned.length <= 1) return;
    const idx = owned.indexOf(this.equippedWeapon);
    const next = owned[(idx + dir + owned.length) % owned.length];
    this.equipWeapon(next);
  }

  reinforceBat() {
    this.batReinforced = true;
    this.weaponDurability.bat = 100;
    this._syncWeaponMesh();
  }

  repairEquippedWeapon(amount) {
    const cur = this.weaponDurability[this.equippedWeapon] ?? 100;
    if (cur >= 100) return false;
    this.weaponDurability[this.equippedWeapon] = clamp(cur + amount, 0, 100);
    return true;
  }

  _syncWeaponMesh() {
    for (const [id, mesh] of Object.entries(this.rig.weaponMeshes)) {
      mesh.visible = id === this.equippedWeapon;
      if (id === 'bat') {
        const band = mesh.getObjectByName('bat_reinforce');
        if (band) band.visible = this.batReinforced;
      }
    }
  }

  modifyHealth(delta) {
    if (!this.alive) return;
    this.health = clamp(this.health + delta, 0, 100);
    if (this.health <= 0) {
      this.alive = false;
    }
  }

  takeDamage(amount) {
    if (!this.alive || this.hurtCooldown > 0) return false;
    this.modifyHealth(-amount);
    this.hurtCooldown = 0.45;
    this.hitFlash = 1.0;
    this.recoilPitch += 0.05;
    this.audio.playPlayerHurt();
    return true;
  }

  startReload() {
    const def = this.getEquippedWeaponDef();
    if (def.type !== 'firearm' || this.reloadTimer > 0) return false;
    const cur = this.magAmmo[def.id] || 0;
    if (cur >= def.magSize) return false;
    if (!this.inventory.has(def.ammoType, 1)) return false;
    this.reloadTimer = def.reloadTime;
    this.reloadDuration = def.reloadTime;
    this.audio.playReload(false);
    return true;
  }

  _finishReload() {
    const def = this.getEquippedWeaponDef();
    const cur = this.magAmmo[def.id] || 0;
    const need = def.magSize - cur;
    const taken = this.inventory.remove(def.ammoType, need);
    this.magAmmo[def.id] = cur + taken;
    this.audio.playReload(true);
  }

  getMuzzleWorldPos() {
    const wp = new THREE.Vector3(0.28, 1.38, 0.72);
    wp.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    wp.add(this.pos);
    return wp;
  }

  triggerMuzzleFlash() {
    this.muzzleFlashTimer = 0.06;
    this.muzzleLight.intensity = 6.0;
  }

  toggleFlashlight() {
    this.flashlightOn = !this.flashlightOn;
    this.audio.playUI('click');
  }

  update(dt, input, collision, settings, timeOfDayFactor) {
    if (!this.alive) return;

    this.animTime += dt;
    if (this.hurtCooldown > 0) this.hurtCooldown -= dt;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt * 2.8);
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.attackAnim > 0) this.attackAnim = Math.max(0, this.attackAnim - dt * 3.8);

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) this.muzzleLight.intensity = 0;
    }

    // Recoil recovery
    this.recoilPitch *= Math.exp(-10 * dt);
    this.recoilYaw *= Math.exp(-10 * dt);

    // Reload tick
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        this._finishReload();
      }
    }

    // Look input
    const look = input.consumeLook();
    const sens = 0.0026 * (settings.mouseSensitivity ?? 1.0);
    const invert = settings.invertY ? -1 : 1;
    this.camYaw -= look.dx * sens;
    this.camPitch = clamp(this.camPitch + look.dy * sens * invert, -0.58, 0.78);

    // Flashlight toggle (F)
    if (input.consumeJustPressed('KeyF')) {
      this.toggleFlashlight();
    }

    // Weapon hotkeys 1-5 & wheel
    for (let i = 0; i < WEAPON_ORDER.length; i++) {
      if (input.consumeJustPressed(`Digit${i + 1}`)) {
        this.equipWeapon(WEAPON_ORDER[i]);
      }
    }
    const wheel = input.consumeWheel();
    if (wheel !== 0) {
      this.cycleWeapon(wheel > 0 ? 1 : -1);
    }

    // Reload key
    if (input.consumeJustPressed('KeyR')) {
      this.startReload();
    }

    // Movement relative to camera yaw (camera looks toward -sin(yaw), -cos(yaw))
    const move = input.getMoveVector();
    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);

    let dirX = fwdX * move.y + rightX * move.x;
    let dirZ = fwdZ * move.y + rightZ * move.x;
    const mag = Math.hypot(dirX, dirZ);
    if (mag > 0.001) {
      dirX /= mag;
      dirZ /= mag;
    }

    const wantSprint = input.isSprinting() && mag > 0.15 && this.stamina > 8 && this.hunger > 5;
    const lowVitalPenalty = (this.hunger <= 5 || this.hydration <= 5) ? 0.78 : 1.0;
    const maxSpeed = (wantSprint ? 7.35 : 4.25) * lowVitalPenalty;

    const targetVx = dirX * maxSpeed;
    const targetVz = dirZ * maxSpeed;
    const accel = this.isGrounded ? 16 : 6;
    this.vel.x += (targetVx - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (targetVz - this.vel.z) * Math.min(1, accel * dt);

    // Jump
    if (input.consumeJustPressed('Space') && this.isGrounded && this.stamina >= 12) {
      this.vel.y = 7.6;
      this.isGrounded = false;
      this.stamina = Math.max(0, this.stamina - 12);
    }

    // Gravity
    this.vel.y -= GRAVITY * dt;

    // Integrate & collide
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    collision.resolveCircle(this.pos, PLAYER_RADIUS, PLAYER_HEIGHT);

    // World bounds
    const limit = WORLD_HALF_SIZE - 1.5;
    this.pos.x = clamp(this.pos.x, -limit, limit);
    this.pos.z = clamp(this.pos.z, -limit, limit);

    this.pos.y += this.vel.y * dt;
    const groundY = collision.getGroundHeight(this.pos.x, this.pos.z, this.pos.y);
    if (this.pos.y <= groundY) {
      this.pos.y = groundY;
      this.vel.y = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }

    this.currentSpeed = Math.hypot(this.vel.x, this.vel.z);

    // Character facing: face camera forward when aiming/shooting gun, or movement direction
    const isGun = this.getEquippedWeaponDef().type === 'firearm';
    if (isGun && (input.isAttackHeld() || this.attackAnim > 0.1 || input.pointerLocked)) {
      const targetYaw = this.camYaw + Math.PI;
      this.yaw = lerpAngle(this.yaw, targetYaw, Math.min(1, dt * 14));
    } else if (this.currentSpeed > 0.35) {
      const moveYaw = Math.atan2(this.vel.x, this.vel.z);
      this.yaw = lerpAngle(this.yaw, moveYaw, Math.min(1, dt * 11));
    }

    // Stamina drain / regen
    if (wantSprint && this.currentSpeed > 4.6) {
      this.stamina = Math.max(0, this.stamina - 21 * dt);
    } else {
      const regen = this.hydration > 15 ? 16 : 8;
      this.stamina = Math.min(100, this.stamina + regen * dt);
    }

    // Hunger & Hydration gentle survival pressure
    const exertion = wantSprint ? 1.7 : 1.0;
    this.hunger = Math.max(0, this.hunger - 0.17 * exertion * dt);
    this.hydration = Math.max(0, this.hydration - 0.24 * exertion * dt);
    if (this.hunger <= 0 || this.hydration <= 0) {
      this.modifyHealth(-1.35 * dt);
    }

    // Indoors check & flashlight brightness
    this.isIndoors = collision.isIndoors(this.pos.x, this.pos.z);
    const nightBoost = 1.0 - timeOfDayFactor * 0.55;
    this.flashlight.intensity = this.flashlightOn ? (this.isIndoors ? 3.8 : 2.6 + nightBoost * 1.4) : 0;

    // Footstep SFX
    if (this.isGrounded && this.currentSpeed > 1.1) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = wantSprint ? 0.3 : 0.46;
        const surf = this.isIndoors ? 'tile' : 'concrete';
        this.audio.playFootstep(surf, wantSprint);
      }
    }

    // Sync mesh & animations
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;

    animateHumanRig(this.rig, {
      speed: this.currentSpeed,
      time: this.animTime,
      weaponId: this.equippedWeapon,
      attackProgress: this.attackAnim,
      isGrounded: this.isGrounded,
      aimPitch: -this.camPitch * 0.7
    });

    // Subtle hit flash tint
    if (this.hitFlash > 0.01) {
      this.rig.materials[1].emissive.setRGB(this.hitFlash * 0.45, 0, 0);
    } else {
      this.rig.materials[1].emissive.setRGB(0, 0, 0);
    }
  }

  getNoiseLevel() {
    if (this.currentSpeed > 5.0) return 14;
    if (this.currentSpeed > 1.5) return 6;
    return 0;
  }

  serialize() {
    return {
      x: this.pos.x,
      y: this.pos.y,
      z: this.pos.z,
      yaw: this.yaw,
      camYaw: this.camYaw,
      camPitch: this.camPitch,
      health: this.health,
      stamina: this.stamina,
      hunger: this.hunger,
      hydration: this.hydration,
      unlockedWeapons: Array.from(this.unlockedWeapons),
      equippedWeapon: this.equippedWeapon,
      batReinforced: this.batReinforced,
      weaponDurability: { ...this.weaponDurability },
      magAmmo: { ...this.magAmmo },
      kills: this.kills,
      flashlightOn: this.flashlightOn
    };
  }

  deserialize(data) {
    if (!data) return;
    this.pos.set(data.x ?? -62, data.y ?? 0, data.z ?? 66);
    this.yaw = data.yaw ?? Math.PI;
    this.camYaw = data.camYaw ?? Math.PI;
    this.camPitch = data.camPitch ?? 0.2;
    this.health = clamp(data.health ?? 100, 10, 100);
    this.stamina = clamp(data.stamina ?? 100, 0, 100);
    this.hunger = clamp(data.hunger ?? 90, 0, 100);
    this.hydration = clamp(data.hydration ?? 90, 0, 100);
    this.unlockedWeapons = new Set(data.unlockedWeapons || ['bat', 'knife']);
    this.equippedWeapon = this.unlockedWeapons.has(data.equippedWeapon) ? data.equippedWeapon : 'bat';
    this.batReinforced = Boolean(data.batReinforced);
    this.weaponDurability = { ...this.weaponDurability, ...(data.weaponDurability || {}) };
    this.magAmmo = { ...this.magAmmo, ...(data.magAmmo || {}) };
    this.kills = data.kills ?? 0;
    this.flashlightOn = data.flashlightOn !== false;
    this.alive = true;
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
    this._syncWeaponMesh();
  }
}
