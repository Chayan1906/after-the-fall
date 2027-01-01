import * as THREE from 'three';
import { WORLD_HALF_SIZE, ZOMBIE_TYPES } from '../config/constants.js';
import { clamp, dist2D, lerpAngle, randRange } from '../utils/math.js';
import { animateZombieRig, buildCharacterRig } from './CharacterRig.js';
import { SkeletonAnimator } from './SkeletonAnimator.js';

let nextZombieId = 1;

export class Zombie {
  constructor(scene, typeId, x, z, opts = {}) {
    const spec = ZOMBIE_TYPES[typeId] || ZOMBIE_TYPES.normal;
    this.id = nextZombieId++;
    this.typeId = spec.id;
    this.spec = spec;
    this.scene = scene;
    this.name = opts.name || spec.name;
    this.isBoss = Boolean(spec.isBoss);
    this.tag = opts.tag || null;
    this.onDeath = opts.onDeath || null;

    this.mesh = new THREE.Group();
    this.mesh.position.set(x, 0, z);
    scene.add(this.mesh);

    // Fallback procedural rig until real CC0 rigged zombie GLB attaches
    this.rig = buildCharacterRig({
      isZombie: true,
      skinColor: spec.skinColor,
      clothColor: spec.clothColor,
      pantsColor: 0x202225,
      accentColor: spec.accentColor,
      eyeColor: spec.eyeColor,
      scale: spec.scale,
      isBoss: this.isBoss,
      isArmored: spec.id === 'tank' || spec.id === 'special_warden',
      emissiveEyes: true
    });
    this.mesh.add(this.rig.root);

    this.gltfRoot = null;
    this.skelAnim = null;
    this.hitMaterials = this.rig.materials;

    this.pos = new THREE.Vector3(x, 0, z);
    this.home = new THREE.Vector3(x, 0, z);
    this.patrolTarget = new THREE.Vector3(x, 0, z);
    this.investigateTarget = new THREE.Vector3();
    this.yaw = randRange(0, Math.PI * 2);

    this.hp = spec.hp;
    this.maxHp = spec.hp;
    this.alive = true;
    this.state = opts.initialState || 'patrol';
    this.stateTimer = randRange(1, 3.5);
    this.attackTimer = 0;
    this.attackAnim = 0;
    this.screamTimer = randRange(2, 5);
    this.staggerTimer = 0;
    this.hitFlash = 0;
    this.deathTimer = 0;
    this.growlTimer = randRange(3, 12);
    this.animTime = Math.random() * 10;
    this.speed = 0;
    this.alertMemory = 0;
    this.knockVx = 0;
    this.knockVz = 0;
    this.targetPos = null;
    this.hasAttackHit = false;
  }

  attachGLTFModel(assetManager) {
    const modelKey =
      this.typeId === 'runner' ? 'zombie_runner' :
      this.typeId === 'screamer' || this.typeId === 'tank' ? 'zombie_worker' :
      this.typeId === 'special_warden' || this.typeId === 'special_apex' ? 'zombie_armored' :
      'zombie_normal';

    const cloned = assetManager.cloneCharacter(modelKey, this.spec.height);
    if (!cloned) return false;

    assetManager.tintZombieCharacter(cloned.root, this.spec);
    this.rig.root.visible = false;
    this.gltfRoot = cloned.root;
    this.mesh.add(this.gltfRoot);
    this.skelAnim = new SkeletonAnimator(this.gltfRoot);

    // Subtle eerie glowing eyes / boss aura on real rigged head bone
    const mats = [];
    this.gltfRoot.traverse((c) => {
      if (!c.isMesh && !c.isSkinnedMesh) return;
      const arr = Array.isArray(c.material) ? c.material : [c.material];
      arr.forEach((m) => { if (m && m.emissive) mats.push(m); });
    });
    if (mats.length) this.hitMaterials = mats;

    if (this.isBoss) {
      const aura = new THREE.Mesh(
        new THREE.RingGeometry(0.68, 0.88, 24),
        new THREE.MeshBasicMaterial({ color: this.spec.eyeColor, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
      );
      aura.rotation.x = -Math.PI / 2;
      aura.position.y = 0.08;
      this.mesh.add(aura);
    }
    return true;
  }

  hearSound(sx, sz, radius) {
    if (!this.alive || this.state === 'dead') return;
    const d = dist2D(this.pos.x, this.pos.z, sx, sz);
    const maxHear = Math.max(radius, this.spec.hearRange * 0.65);
    if (d <= radius + 4 && d <= Math.max(radius + 6, maxHear)) {
      if (this.state === 'patrol' || this.state === 'return') {
        this.investigateTarget.set(sx, 0, sz);
        this.state = 'investigate';
        this.stateTimer = 8.0;
      } else if (this.state === 'investigate') {
        this.investigateTarget.set(sx, 0, sz);
        this.stateTimer = 8.0;
      }
    }
  }

  alertToTarget(tx, tz) {
    if (!this.alive) return;
    this.investigateTarget.set(tx, 0, tz);
    this.state = 'chase';
    this.alertMemory = 12.0;
  }

  takeDamage(amount, knockX = 0, knockZ = 0, knockForce = 0) {
    if (!this.alive) return false;
    this.hp -= amount;
    this.hitFlash = 1.0;
    this.staggerTimer = this.isBoss ? 0.08 : 0.22;
    this.knockVx += knockX * knockForce;
    this.knockVz += knockZ * knockForce;

    if (this.state === 'patrol' || this.state === 'return' || this.state === 'investigate') {
      this.state = 'chase';
      this.alertMemory = 15;
    }

    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      this.state = 'dead';
      this.deathTimer = 0;
      if (this.onDeath) this.onDeath(this);
      return true;
    }
    return false;
  }

  update(dt, player, collision, allZombies, audio, onScream, canThink = true) {
    if (!this.alive) {
      this.deathTimer += dt;
      if (this.deathTimer < 0.8) {
        const targetObj = this.gltfRoot || this.rig.bodyPivot;
        targetObj.rotation.x = clamp(this.deathTimer * 2.1, 0, Math.PI * 0.48);
        targetObj.position.y = Math.max(-0.18, this.gltfRoot ? this.deathTimer * 0.14 : -this.deathTimer * 0.7);
      }
      if (this.deathTimer > 22) this.mesh.visible = false;
      return;
    }

    this.animTime += dt;
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt * 5);
      for (const m of this.hitMaterials) m.emissive.setRGB(this.hitFlash * 0.75, this.hitFlash * 0.1, this.hitFlash * 0.1);
    } else if (this.hitMaterials.length && this.hitMaterials[0].emissive.r > 0) {
      for (const m of this.hitMaterials) m.emissive.setRGB(0, 0, 0);
    }

    if (this.staggerTimer > 0) this.staggerTimer = Math.max(0, this.staggerTimer - dt);
    if (this.attackTimer > 0) this.attackTimer -= dt;
    if (this.attackAnim > 0) this.attackAnim = Math.max(0, this.attackAnim - dt * 2.8);
    if (this.screamTimer > 0) this.screamTimer -= dt;

    if (Math.abs(this.knockVx) > 0.05 || Math.abs(this.knockVz) > 0.05) {
      this.pos.x += this.knockVx * dt;
      this.pos.z += this.knockVz * dt;
      this.knockVx *= Math.exp(-9 * dt);
      this.knockVz *= Math.exp(-9 * dt);
      collision.resolveCircle(this.pos, this.spec.radius, this.spec.height);
    }

    const distPlayer = dist2D(this.pos.x, this.pos.z, player.pos.x, player.pos.z);
    if (!canThink && distPlayer > 55) {
      this.speed = 0;
      return;
    }

    this.growlTimer -= dt;
    if (this.growlTimer <= 0 && distPlayer < 26) {
      audio.playZombieGrowl(this.spec.id, this.pos, player);
      this.growlTimer = this.state === 'chase' ? randRange(4.5, 9) : randRange(9, 17);
    }

    const playerNoise = player.getNoiseLevel();
    const stealthMult = player.crouching ? 0.58 : 1.0;
    const effectiveDetect = (this.spec.detectRange + (player.flashlightOn && !player.isIndoors ? 3 : 0)) * stealthMult;
    let seesPlayer = false;
    if (player.alive && distPlayer < effectiveDetect) {
      seesPlayer = collision.hasLineOfSight(
        this.pos.x, this.pos.y + 1.45, this.pos.z,
        player.pos.x, player.pos.y + (player.crouching ? 0.85 : 1.25), player.pos.z
      );
    }

    if (seesPlayer || (player.alive && distPlayer < Math.max(player.crouching ? 2.2 : 3.5, playerNoise))) {
      this.alertMemory = 10.0;
      if (this.state !== 'attack' && this.state !== 'scream') this.state = 'chase';
    }

    let moveX = 0;
    let moveZ = 0;
    let targetSpd = 0;

    if (this.state === 'scream') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) this.state = 'chase';
    } else if (this.state === 'patrol') {
      this.stateTimer -= dt;
      const dTarget = dist2D(this.pos.x, this.pos.z, this.patrolTarget.x, this.patrolTarget.z);
      if (this.stateTimer <= 0 || dTarget < 1.1) {
        this.patrolTarget.set(this.home.x + randRange(-10, 10), 0, this.home.z + randRange(-10, 10));
        this.stateTimer = randRange(3.5, 7.5);
      }
      if (dTarget > 0.8) {
        moveX = (this.patrolTarget.x - this.pos.x) / dTarget;
        moveZ = (this.patrolTarget.z - this.pos.z) / dTarget;
        targetSpd = this.spec.patrolSpeed;
      }
    } else if (this.state === 'investigate') {
      this.stateTimer -= dt;
      const dTarget = dist2D(this.pos.x, this.pos.z, this.investigateTarget.x, this.investigateTarget.z);
      if (dTarget > 1.2 && this.stateTimer > 0) {
        moveX = (this.investigateTarget.x - this.pos.x) / dTarget;
        moveZ = (this.investigateTarget.z - this.pos.z) / dTarget;
        targetSpd = this.spec.speed * 0.72;
      } else {
        this.state = 'return';
      }
    } else if (this.state === 'return') {
      const dHome = dist2D(this.pos.x, this.pos.z, this.home.x, this.home.z);
      if (dHome > 2.2) {
        moveX = (this.home.x - this.pos.x) / dHome;
        moveZ = (this.home.z - this.pos.z) / dHome;
        targetSpd = this.spec.patrolSpeed * 1.15;
      } else {
        this.state = 'patrol';
      }
    } else if (this.state === 'chase') {
      if (this.spec.screamRadius && this.screamTimer <= 0 && distPlayer < 22 && distPlayer > 5) {
        this.state = 'scream';
        this.stateTimer = 1.15;
        this.screamTimer = this.spec.screamCooldown || 12;
        audio.playZombieGrowl('screamer', this.pos, player);
        if (onScream) onScream(this);
        this.speed = 0;
        if (this.skelAnim) this.skelAnim.updateZombie({ state: 'scream', speed: 0, time: this.animTime, type: this.spec.id });
        else animateZombieRig(this.rig, { state: 'scream', speed: 0, time: this.animTime, type: this.spec.id });
        return;
      }

      if (!player.alive) {
        this.state = 'return';
      } else if (distPlayer <= this.spec.attackRange) {
        this.state = 'attack';
        this.attackAnim = 1.0;
        this.attackTimer = this.spec.attackCooldown;
        this.hasAttackHit = false;
      } else {
        this.alertMemory -= dt;
        const goalX = this.targetPos && distPlayer > 28 ? this.targetPos.x : player.pos.x;
        const goalZ = this.targetPos && distPlayer > 28 ? this.targetPos.z : player.pos.z;
        const dGoal = Math.max(0.01, dist2D(this.pos.x, this.pos.z, goalX, goalZ));
        moveX = (goalX - this.pos.x) / dGoal;
        moveZ = (goalZ - this.pos.z) / dGoal;
        targetSpd = this.spec.speed;
        if (!this.isBoss && !this.targetPos && this.alertMemory <= 0 && distPlayer > this.spec.detectRange * 1.35) {
          this.state = 'return';
        }
      }
    } else if (this.state === 'attack') {
      this.yaw = lerpAngle(this.yaw, Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z), Math.min(1, dt * 10));
      if (!this.hasAttackHit && this.attackAnim < 0.62) {
        this.hasAttackHit = true;
        if (player.alive && distPlayer <= this.spec.attackRange + 0.55) player.takeDamage(this.spec.attackDamage);
      }
      if (this.attackTimer <= 0) this.state = 'chase';
    }

    if (targetSpd > 0) {
      let sepX = 0;
      let sepZ = 0;
      for (let i = 0; i < allZombies.length; i++) {
        const other = allZombies[i];
        if (other === this || !other.alive) continue;
        const d = dist2D(this.pos.x, this.pos.z, other.pos.x, other.pos.z);
        const minSep = this.spec.radius + other.spec.radius + 0.25;
        if (d > 0.01 && d < minSep) {
          const push = (minSep - d) / minSep;
          sepX += ((this.pos.x - other.pos.x) / d) * push * 0.9;
          sepZ += ((this.pos.z - other.pos.z) / d) * push * 0.9;
        }
      }
      moveX += sepX;
      moveZ += sepZ;
      const len = Math.hypot(moveX, moveZ);
      if (len > 0.01) { moveX /= len; moveZ /= len; }

      if (this.staggerTimer > 0) targetSpd *= 0.25;
      this.pos.x += moveX * targetSpd * dt;
      this.pos.z += moveZ * targetSpd * dt;
      collision.resolveCircle(this.pos, this.spec.radius, this.spec.height);

      const lim = WORLD_HALF_SIZE - 1.8;
      this.pos.x = clamp(this.pos.x, -lim, lim);
      this.pos.z = clamp(this.pos.z, -lim, lim);
      this.yaw = lerpAngle(this.yaw, Math.atan2(moveX, moveZ), Math.min(1, dt * 7));
      this.speed = targetSpd;
    } else {
      this.speed = 0;
    }

    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;

    if (this.skelAnim) {
      this.skelAnim.updateZombie({
        state: this.state,
        speed: this.speed,
        time: this.animTime,
        attackProgress: this.attackAnim,
        stagger: this.staggerTimer * 3,
        type: this.spec.id
      });
    } else {
      animateZombieRig(this.rig, {
        state: this.state,
        speed: this.speed,
        time: this.animTime,
        attackProgress: this.attackAnim,
        stagger: this.staggerTimer * 3,
        type: this.spec.id
      });
    }
  }

  dispose() {
    this.scene.remove(this.mesh);
  }
}
