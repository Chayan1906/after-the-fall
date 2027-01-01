import * as THREE from 'three';
import { dist2D } from '../utils/math.js';

export class CombatSystem {
  constructor(player, zombies, collision, particles, audio) {
    this.player = player;
    this.zombies = zombies;
    this.collision = collision;
    this.particles = particles;
    this.audio = audio;
    this.onHitFeedback = null;
    this.onKill = null;
    this.onNoise = null;
    this.cameraShake = 0;
  }

  update(dt) {
    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 4.5);
    }
  }

  tryAttack(camera, isHeld, isJustPressed) {
    const p = this.player;
    if (!p.alive || p.attackCooldown > 0 || p.reloadTimer > 0) return false;
    const def = p.getEquippedWeaponDef();

    // Semi-auto vs automatic fire feel
    if (def.id === 'pistol' || def.id === 'shotgun' || def.type === 'melee') {
      if (!isJustPressed && !(def.type === 'melee' && isHeld && p.attackCooldown <= 0)) return false;
    } else if (!isHeld) {
      return false;
    }

    if (def.type === 'melee') {
      return this._doMelee(def);
    }
    return this._doFirearm(def, camera);
  }

  _doMelee(def) {
    const p = this.player;
    if (p.stamina < def.staminaCost * 0.5) return false;
    p.stamina = Math.max(0, p.stamina - def.staminaCost);
    p.attackCooldown = def.fireRate;
    p.attackAnim = 1.0;

    // Face camera forward during swing
    const aimX = -Math.sin(p.camYaw);
    const aimZ = -Math.cos(p.camYaw);
    p.yaw = Math.atan2(aimX, aimZ);

    this.audio.playWeapon(def.id);
    if (this.onNoise) this.onNoise(p.pos.x, p.pos.z, def.noiseRadius);

    const durMult = (p.weaponDurability[def.id] ?? 100) <= 10 ? 0.55 : 1.0;
    const baseDmg = (def.id === 'bat' && p.batReinforced ? def.reinforcedDamage : def.damage) * durMult;

    let hitAny = false;
    for (const z of this.zombies) {
      if (!z.alive) continue;
      const d = dist2D(p.pos.x, p.pos.z, z.pos.x, z.pos.z);
      if (d > def.range + z.spec.radius) continue;
      const toX = (z.pos.x - p.pos.x) / Math.max(0.01, d);
      const toZ = (z.pos.z - p.pos.z) / Math.max(0.01, d);
      const dot = toX * aimX + toZ * aimZ;
      if (dot < Math.cos(def.arc)) continue;

      const killed = z.takeDamage(baseDmg, toX, toZ, def.knockback);
      this.particles.spawnBurst(z.pos.x, z.pos.y + 1.25, z.pos.z, 0x8f1616, 10, 4.2, 0.08, 13, 0.45);
      hitAny = true;
      if (this.onHitFeedback) this.onHitFeedback(false, killed, z);
      if (killed && this.onKill) this.onKill(z);
    }

    if (hitAny) {
      this.audio.playHit(true, false);
      this.cameraShake = Math.min(0.45, this.cameraShake + 0.16);
      p.weaponDurability[def.id] = Math.max(0, (p.weaponDurability[def.id] ?? 100) - def.durabilityLoss);
    }
    return true;
  }

  _doFirearm(def, camera) {
    const p = this.player;
    const curMag = p.magAmmo[def.id] || 0;
    if (curMag <= 0) {
      this.audio.playEmptyClick();
      p.attackCooldown = 0.25;
      p.startReload();
      return false;
    }

    p.magAmmo[def.id] = curMag - 1;
    p.attackCooldown = def.fireRate;
    p.attackAnim = 1.0;
    p.recoilPitch += def.cameraKick;
    p.recoilYaw += (Math.random() - 0.5) * def.cameraKick * 0.65;
    p.weaponDurability[def.id] = Math.max(0, (p.weaponDurability[def.id] ?? 100) - def.durabilityLoss);
    p.triggerMuzzleFlash();
    this.cameraShake = Math.min(0.55, this.cameraShake + def.cameraKick * 3.8);

    // Ensure character faces firing direction
    p.yaw = p.camYaw + Math.PI;
    this.audio.playWeapon(def.id);
    if (this.onNoise) this.onNoise(p.pos.x, p.pos.z, def.noiseRadius);

    const origin = camera.position.clone();
    const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const muzzle = p.getMuzzleWorldPos();

    // Small muzzle smoke/spark puff
    this.particles.spawnBurst(muzzle.x, muzzle.y, muzzle.z, 0xffd27a, 4, 2.2, 0.05, 2, 0.14);

    let hitSomething = false;
    let headshotAny = false;
    let killedAny = false;
    const durMult = (p.weaponDurability[def.id] ?? 100) <= 10 ? 0.65 : 1.0;

    for (let pel = 0; pel < def.pellets; pel++) {
      const dir = camDir.clone();
      if (def.spread > 0) {
        dir.x += (Math.random() - 0.5) * def.spread;
        dir.y += (Math.random() - 0.5) * def.spread;
        dir.z += (Math.random() - 0.5) * def.spread;
        dir.normalize();
      }

      const wallHit = this.collision.raycast(
        origin.x, origin.y, origin.z,
        dir.x, dir.y, dir.z,
        def.range, 'bullets'
      );
      let bestDist = wallHit ? wallHit.distance : def.range;
      let hitZombie = null;
      let hitHead = false;
      let hitPoint = wallHit ? new THREE.Vector3(wallHit.x, wallHit.y, wallHit.z) : origin.clone().addScaledVector(dir, def.range);

      // Ray vs cylinder/capsule for each living zombie
      for (const z of this.zombies) {
        if (!z.alive) continue;
        const cx = z.pos.x;
        const cz = z.pos.z;
        const dx = cx - origin.x;
        const dz = cz - origin.z;
        const horizLenSq = dir.x * dir.x + dir.z * dir.z;
        if (horizLenSq < 1e-5) continue;
        const t = (dx * dir.x + dz * dir.z) / horizLenSq;
        if (t < 1.2 || t >= bestDist) continue;
        const px = origin.x + dir.x * t;
        const py = origin.y + dir.y * t;
        const pz = origin.z + dir.z * t;
        const rad = z.spec.radius * 1.18;
        const dSq = (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
        if (dSq > rad * rad) continue;
        if (py < z.pos.y - 0.1 || py > z.pos.y + z.spec.height + 0.25) continue;

        bestDist = t;
        hitZombie = z;
        hitHead = py >= z.pos.y + z.spec.height * 0.72;
        hitPoint.set(px, py, pz);
      }

      this.particles.spawnTracer(muzzle, hitPoint, 0xffe4a0, 0.06);

      if (hitZombie) {
        const dmg = def.damage * durMult * (hitHead ? def.headshotMult : 1.0);
        const k = hitZombie.takeDamage(dmg, dir.x, dir.z, def.knockback);
        this.particles.spawnBurst(hitPoint.x, hitPoint.y, hitPoint.z, hitHead ? 0xd41c1c : 0x8f1818, hitHead ? 10 : 6, 4.5, 0.075, 13, 0.4);
        hitSomething = true;
        if (hitHead) headshotAny = true;
        if (k) {
          killedAny = true;
          if (this.onKill) this.onKill(hitZombie);
        }
        if (this.onHitFeedback) this.onHitFeedback(hitHead, k, hitZombie);
      } else if (wallHit) {
        this.particles.spawnBurst(wallHit.x, wallHit.y, wallHit.z, 0xb8b09c, 4, 3.0, 0.06, 12, 0.28);
      }
    }

    if (hitSomething) {
      this.audio.playHit(false, headshotAny);
    }
    if (p.magAmmo[def.id] <= 0 && p.inventory.has(def.ammoType, 1)) {
      p.startReload();
    }
    return true;
  }
}
