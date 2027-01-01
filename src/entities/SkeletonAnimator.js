import * as THREE from 'three';

const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();

function setBoneOffset(bones, rest, name, rx, ry, rz) {
  const b = bones[name];
  const r = rest[name];
  if (!b || !r) return;
  _euler.set(rx, ry, rz, 'XYZ');
  _quat.setFromEuler(_euler);
  b.quaternion.copy(r).multiply(_quat);
}

export class SkeletonAnimator {
  constructor(root) {
    this.root = root;
    this.bones = {};
    this.rest = {};
    this.hipsRestY = 0;

    root.traverse((obj) => {
      if (!obj.isBone) return;
      this.bones[obj.name] = obj;
      this.rest[obj.name] = obj.quaternion.clone();
    });
    if (this.bones.Hips) {
      this.hipsRestY = this.bones.Hips.position.y;
    }
  }

  getRightHandBone() {
    return this.bones['Hand.R'] || this.bones['mixamorig:RightHand'] || null;
  }

  updateZombie({ state = 'patrol', speed = 0, time = 0, attackProgress = 0, stagger = 0, type = 'normal' }) {
    const isRunner = type === 'runner';
    const isTank = type === 'tank' || type === 'special_warden' || type === 'special_apex';
    const freq = isRunner ? 11.5 : state === 'chase' ? 6.4 : 3.0;
    const amp = speed > 0.2 ? (isRunner ? 0.82 : isTank ? 0.42 : 0.52) : 0.03;
    const walk = Math.sin(time * freq) * amp;
    const kneeL = Math.max(0, -Math.cos(time * freq)) * amp * 0.85;
    const kneeR = Math.max(0, Math.cos(time * freq)) * amp * 0.85;
    // Scale walk bob relative to Hips rest Y (Quaternius armatures use scale 100, so raw 0.065 = 6.5m jump!)
    const bobRatio = speed > 0.2 ? Math.abs(Math.cos(time * freq)) * (isRunner ? 0.045 : 0.025) : Math.sin(time * 1.8) * 0.006;
    const bob = this.hipsRestY * bobRatio;

    if (this.bones.Hips) {
      this.bones.Hips.position.y = this.hipsRestY + bob;
    }

    if (state === 'scream') {
      if (this.bones.Hips) this.bones.Hips.position.y = this.hipsRestY;
      setBoneOffset(this.bones, this.rest, 'Chest', -0.35, 0, Math.sin(time * 24) * 0.08);
      setBoneOffset(this.bones, this.rest, 'Head', -0.55, 0, Math.sin(time * 28) * 0.09);
      setBoneOffset(this.bones, this.rest, 'UpperArm.L', -1.8, 0, -0.55);
      setBoneOffset(this.bones, this.rest, 'UpperArm.R', -1.8, 0, 0.55);
      setBoneOffset(this.bones, this.rest, 'LowerArm.L', -0.35, 0, 0);
      setBoneOffset(this.bones, this.rest, 'LowerArm.R', -0.35, 0, 0);
      return;
    }

    const hunch = (isRunner ? 0.36 : 0.22) - stagger * 0.42;
    setBoneOffset(this.bones, this.rest, 'Abdomen', hunch * 0.5, 0, Math.sin(time * freq * 0.5) * 0.07);
    setBoneOffset(this.bones, this.rest, 'Chest', hunch * 0.55, Math.sin(time * freq * 0.5) * 0.09, Math.sin(time * freq * 0.5) * 0.05);
    setBoneOffset(this.bones, this.rest, 'Head', -hunch * 0.45, Math.sin(time * 1.7) * 0.14, Math.sin(time * 2.2) * 0.12);

    // Legs + natural knee bend
    setBoneOffset(this.bones, this.rest, 'UpperLeg.L', walk, 0, 0);
    setBoneOffset(this.bones, this.rest, 'UpperLeg.R', -walk, 0, 0);
    setBoneOffset(this.bones, this.rest, 'LowerLeg.L', -kneeL, 0, 0);
    setBoneOffset(this.bones, this.rest, 'LowerLeg.R', -kneeR, 0, 0);

    // Arms
    if (attackProgress > 0) {
      const slash = Math.sin(attackProgress * Math.PI);
      setBoneOffset(this.bones, this.rest, 'UpperArm.L', -1.35 - slash * 0.75, 0, -0.15);
      setBoneOffset(this.bones, this.rest, 'UpperArm.R', -1.45 - slash * 0.75, 0, 0.15);
      setBoneOffset(this.bones, this.rest, 'LowerArm.L', -0.45, 0, 0);
      setBoneOffset(this.bones, this.rest, 'LowerArm.R', -0.45, 0, 0);
    } else if (state === 'chase' || state === 'investigate') {
      setBoneOffset(this.bones, this.rest, 'UpperArm.L', -1.25 + Math.sin(time * freq) * 0.2, 0, -0.12);
      setBoneOffset(this.bones, this.rest, 'UpperArm.R', -1.18 - Math.sin(time * freq) * 0.2, 0, 0.12);
      setBoneOffset(this.bones, this.rest, 'LowerArm.L', -0.35, 0, 0);
      setBoneOffset(this.bones, this.rest, 'LowerArm.R', -0.35, 0, 0);
    } else {
      // Shamble arms hanging forward
      setBoneOffset(this.bones, this.rest, 'UpperArm.L', -0.38 + walk * 0.45, 0, -0.06);
      setBoneOffset(this.bones, this.rest, 'UpperArm.R', -0.48 - walk * 0.45, 0, 0.06);
      setBoneOffset(this.bones, this.rest, 'LowerArm.L', -0.25, 0, 0);
      setBoneOffset(this.bones, this.rest, 'LowerArm.R', -0.25, 0, 0);
    }
  }

  updateNPC({ time = 0, aiming = false, attackProgress = 0 }) {
    const breath = Math.sin(time * 2.1) * 0.025;
    setBoneOffset(this.bones, this.rest, 'Chest', breath, 0, 0);
    setBoneOffset(this.bones, this.rest, 'Head', -breath * 0.6, Math.sin(time * 0.7) * 0.12, 0);

    if (aiming) {
      setBoneOffset(this.bones, this.rest, 'UpperArm.R', -1.32 - attackProgress * 0.18, 0, 0.08);
      setBoneOffset(this.bones, this.rest, 'LowerArm.R', -0.25, 0, 0);
      setBoneOffset(this.bones, this.rest, 'UpperArm.L', -1.15 - attackProgress * 0.12, 0.35, -0.18);
      setBoneOffset(this.bones, this.rest, 'LowerArm.L', -0.55, 0, 0);
    } else {
      setBoneOffset(this.bones, this.rest, 'UpperArm.R', -0.18 + breath, 0, 0.12);
      setBoneOffset(this.bones, this.rest, 'LowerArm.R', -0.32, 0, 0);
      setBoneOffset(this.bones, this.rest, 'UpperArm.L', -0.12 + breath, 0, -0.12);
      setBoneOffset(this.bones, this.rest, 'LowerArm.L', -0.22, 0, 0);
    }
  }
}
