import * as THREE from 'three';
import { dist2D, lerpAngle } from '../utils/math.js';
import { animateHumanRig, buildCharacterRig } from './CharacterRig.js';

export class NPC {
  constructor(scene, config) {
    this.id = config.id;
    this.name = config.name;
    this.role = config.role;
    this.scene = scene;
    this.pos = new THREE.Vector3(config.x, config.y || 0, config.z);
    this.yaw = config.yaw || 0;
    this.weaponId = config.weaponId || 'rifle';
    this.canFight = Boolean(config.canFight);
    this.fireCooldown = 0;
    this.attackAnim = 0;
    this.animTime = Math.random() * 10;

    this.rig = buildCharacterRig({
      isZombie: false,
      skinColor: config.skinColor ?? 0xd0a282,
      clothColor: config.clothColor ?? 0x4b5563,
      pantsColor: config.pantsColor ?? 0x26292e,
      hairColor: config.hairColor ?? 0x201a16,
      accentColor: config.accentColor ?? 0x8f402e,
      backpack: Boolean(config.backpack),
      hasPonytail: Boolean(config.hasPonytail),
      hasCoat: Boolean(config.hasCoat),
      scale: config.scale ?? 1.0
    });
    this.mesh = this.rig.root;
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
    scene.add(this.mesh);

    if (config.showWeapon && this.rig.weaponMeshes[this.weaponId]) {
      this.rig.weaponMeshes[this.weaponId].visible = true;
    }

    // Floating subtle role marker halo for clarity
    if (config.markerColor) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.56, 20),
        new THREE.MeshBasicMaterial({ color: config.markerColor, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.05;
      this.mesh.add(ring);
    }
  }

  update(dt, player, zombies, defending, particles, audio) {
    this.animTime += dt;
    if (this.attackAnim > 0) this.attackAnim = Math.max(0, this.attackAnim - dt * 4);
    if (this.fireCooldown > 0) this.fireCooldown -= dt;

    // Look toward player gently when idle and nearby
    const dp = dist2D(this.pos.x, this.pos.z, player.pos.x, player.pos.z);
    let targetYaw = this.yaw;

    if (defending && this.canFight) {
      let nearest = null;
      let bestD = 32;
      for (const z of zombies) {
        if (!z.alive) continue;
        const d = dist2D(this.pos.x, this.pos.z, z.pos.x, z.pos.z);
        if (d < bestD) {
          bestD = d;
          nearest = z;
        }
      }
      if (nearest) {
        targetYaw = Math.atan2(nearest.pos.x - this.pos.x, nearest.pos.z - this.pos.z);
        if (this.fireCooldown <= 0) {
          this.fireCooldown = 1.15 + Math.random() * 0.55;
          this.attackAnim = 1.0;
          const start = new THREE.Vector3(this.pos.x, this.pos.y + 1.4, this.pos.z);
          const end = new THREE.Vector3(nearest.pos.x, nearest.pos.y + 1.25, nearest.pos.z);
          particles.spawnTracer(start, end, 0xffd27a, 0.07);
          particles.spawnBurst(end.x, end.y, end.z, 0x8f1a1a, 5, 3, 0.07, 10, 0.35);
          audio.playWeapon('rifle');
          nearest.takeDamage(18, (end.x - start.x) / bestD, (end.z - start.z) / bestD, 2.2);
        }
      }
    } else if (dp < 7.5) {
      targetYaw = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
    }

    this.yaw = lerpAngle(this.yaw, targetYaw, Math.min(1, dt * 4));
    this.mesh.rotation.y = this.yaw;
    animateHumanRig(this.rig, {
      speed: 0,
      time: this.animTime,
      weaponId: this.canFight ? this.weaponId : 'knife',
      attackProgress: this.attackAnim
    });
  }

  dispose() {
    this.scene.remove(this.mesh);
  }
}
