import * as THREE from 'three';
import { dist2D, lerpAngle } from '../utils/math.js';
import { animateHumanRig, buildCharacterRig } from './CharacterRig.js';
import { SkeletonAnimator } from './SkeletonAnimator.js';

export class NPC {
  constructor(scene, config) {
    this.id = config.id;
    this.name = config.name;
    this.role = config.role;
    this.scene = scene;
    this.pos = new THREE.Vector3(config.x, config.y || 0, config.z);
    this.yaw = config.yaw || 0;
    this.weaponId = config.weaponId || 'rifle';
    this.showWeapon = Boolean(config.showWeapon);
    this.canFight = Boolean(config.canFight);
    this.scale = config.scale ?? 1.0;
    this.fireCooldown = 0;
    this.attackAnim = 0;
    this.animTime = Math.random() * 10;

    this.mesh = new THREE.Group();
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
    scene.add(this.mesh);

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
      scale: this.scale
    });
    this.mesh.add(this.rig.root);
    this.gltfRoot = null;
    this.skelAnim = null;

    if (this.showWeapon && this.rig.weaponMeshes[this.weaponId]) {
      this.rig.weaponMeshes[this.weaponId].visible = true;
    }

    if (config.markerColor) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.56, 20),
        new THREE.MeshBasicMaterial({ color: config.markerColor, transparent: true, opacity: 0.48, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.05;
      this.mesh.add(ring);
    }
  }

  attachGLTFModel(assetManager) {
    const key = ['elena', 'mira', 'marcus', 'rao'].includes(this.id) ? this.id : 'marcus';
    const cloned = assetManager.cloneCharacter(key, 1.76 * this.scale);
    if (!cloned) return false;
    this.rig.root.visible = false;
    this.gltfRoot = cloned.root;
    this.mesh.add(this.gltfRoot);
    this.skelAnim = new SkeletonAnimator(this.gltfRoot);

    if (this.showWeapon) {
      const hand = this.skelAnim.getRightHandBone();
      const wKey = this.weaponId === 'shotgun' ? 'w_shotgun' : 'w_rifle';
      if (hand && assetManager.hasModel(wKey)) {
        hand.updateWorldMatrix(true, false);
        const ws = new THREE.Vector3();
        hand.getWorldScale(ws);
        const inv = ws.y > 0.0001 ? 1 / ws.y : 0.01;
        const wm = assetManager.cloneProp(wKey, 0.72 * inv);
        if (wm) {
          wm.position.set(0.02 * inv, 0.08 * inv, 0.04 * inv);
          wm.rotation.set(-Math.PI * 0.45, Math.PI, 0);
          hand.add(wm);
        }
      }
    }
    return true;
  }

  update(dt, player, zombies, defending, particles, audio) {
    this.animTime += dt;
    if (this.attackAnim > 0) this.attackAnim = Math.max(0, this.attackAnim - dt * 4);
    if (this.fireCooldown > 0) this.fireCooldown -= dt;

    const dp = dist2D(this.pos.x, this.pos.z, player.pos.x, player.pos.z);
    let targetYaw = this.yaw;
    let aiming = false;

    if (defending && this.canFight) {
      let nearest = null;
      let bestD = 34;
      for (const z of zombies) {
        if (!z.alive) continue;
        const d = dist2D(this.pos.x, this.pos.z, z.pos.x, z.pos.z);
        if (d < bestD) { bestD = d; nearest = z; }
      }
      if (nearest) {
        aiming = true;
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

    if (this.skelAnim) {
      this.skelAnim.updateNPC({ time: this.animTime, aiming, attackProgress: this.attackAnim });
    } else {
      animateHumanRig(this.rig, {
        speed: 0,
        time: this.animTime,
        weaponId: this.canFight ? this.weaponId : 'knife',
        attackProgress: this.attackAnim
      });
    }
  }

  dispose() {
    this.scene.remove(this.mesh);
  }
}
