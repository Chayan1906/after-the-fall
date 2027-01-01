import * as THREE from 'three';

function makeWeaponModel(id) {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x26292d, roughness: 0.35, metalness: 0.8 });
  const gunmetal = new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.4, metalness: 0.7 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x7c5332, roughness: 0.82 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xaab2ba, roughness: 0.25, metalness: 0.92 });
  const grip = new THREE.MeshStandardMaterial({ color: 0x1b1d1f, roughness: 0.9 });

  if (id === 'bat') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.019, 0.26, 8), grip);
    handle.position.set(0, 0.12, 0);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.022, 0.68, 10), wood);
    body.position.set(0, 0.56, 0);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.043, 0.08, 10), metal);
    band.position.set(0, 0.78, 0);
    band.name = 'bat_reinforce';
    band.visible = false;
    g.add(handle, body, band);
    g.rotation.x = Math.PI * 0.42;
    g.position.set(0, -0.02, 0.08);
  } else if (id === 'knife') {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.04, 0.14), grip);
    handle.position.set(0, 0, 0.02);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.022, 0.02), metal);
    guard.position.set(0, 0, 0.09);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.036, 0.24), steel);
    blade.position.set(0, 0.004, 0.21);
    g.add(handle, guard, blade);
  } else if (id === 'pistol') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.068, 0.22), metal);
    body.position.set(0, 0.04, 0.12);
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.042, 0.21), gunmetal);
    slide.position.set(0, 0.078, 0.12);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.055), grip);
    h.position.set(0, -0.02, 0.03);
    h.rotation.x = -0.25;
    g.add(body, slide, h);
  } else if (id === 'shotgun') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 8), metal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.06, 0.32);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.45, 8), gunmetal);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.024, 0.25);
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.078, 0.22), metal);
    receiver.position.set(0, 0.048, 0.08);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.05, 0.16), wood);
    pump.position.set(0, 0.02, 0.28);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.09, 0.28), wood);
    stock.position.set(0, 0.015, -0.14);
    stock.rotation.x = 0.18;
    g.add(barrel, tube, receiver, pump, stock);
  } else if (id === 'rifle') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.088, 0.38), metal);
    body.position.set(0, 0.05, 0.14);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 8), gunmetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.065, 0.46);
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.058, 0.26), grip);
    shroud.position.set(0, 0.058, 0.34);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.16, 0.06), metal);
    mag.position.set(0, -0.04, 0.18);
    mag.rotation.x = 0.2;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.1, 0.26), grip);
    stock.position.set(0, 0.038, -0.14);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.045, 0.09), gunmetal);
    sight.position.set(0, 0.115, 0.14);
    g.add(body, barrel, shroud, mag, stock, sight);
  }

  g.traverse((c) => {
    if (c.isMesh) c.castShadow = true;
  });
  return g;
}

export function buildCharacterRig(options = {}) {
  const {
    isZombie = false,
    skinColor = 0xd2a488,
    clothColor = 0x35473e,
    pantsColor = 0x2a2e33,
    hairColor = 0x1e1916,
    accentColor = 0x8f402e,
    eyeColor = 0x181a1c,
    backpack = false,
    scale = 1.0,
    isBoss = false,
    emissiveEyes = false,
    hasPonytail = false,
    hasCoat = false,
    isArmored = false
  } = options;

  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: isZombie ? 0.92 : 0.78 });
  const clothMat = new THREE.MeshStandardMaterial({ color: clothColor, roughness: 0.88 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.92 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1d1b1a, roughness: 0.95 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.9 });
  const eyeMat = emissiveEyes
    ? new THREE.MeshBasicMaterial({ color: eyeColor })
    : new THREE.MeshStandardMaterial({ color: eyeColor, roughness: 0.3 });

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Pelvis / Hips (organic tapered capsule feel)
  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.2, 10), pantsMat);
  hips.scale.set(1.15, 1, 0.72);
  hips.position.y = 0.88;
  hips.castShadow = true;
  bodyPivot.add(hips);

  // Torso (broad shoulders, slimmer waist — far more realistic human/zombie silhouette!)
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(isZombie ? 0.21 : 0.24, isZombie ? 0.16 : 0.19, 0.56, 10),
    clothMat
  );
  torso.scale.set(1.08, 1, 0.68);
  torso.position.y = 1.2;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Jacket collar / scarf / boss armor plates
  if (!isZombie || isArmored) {
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.3), accentMat);
    collar.position.set(0, 1.46, 0);
    bodyPivot.add(collar);
  }
  if (isArmored || isBoss) {
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.36, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.5, metalness: 0.6 })
    );
    plate.position.set(0, 1.26, 0.01);
    bodyPivot.add(plate);
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.06),
      new THREE.MeshBasicMaterial({ color: eyeColor })
    );
    core.position.set(0, 1.28, 0.17);
    bodyPivot.add(core);
  }

  if (hasCoat) {
    const coat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.38, 0.3), clothMat);
    coat.position.set(0, 0.78, -0.01);
    bodyPivot.add(coat);
  }

  if (isZombie && !isBoss) {
    // Torn gore patch on torso
    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.04), accentMat);
    patch.position.set(0.08, 1.18, 0.14);
    bodyPivot.add(patch);
  }

  // Tactical survival backpack matching concept references (twin pouches, webbing, bedroll, side gear)
  if (backpack) {
    const packMat = new THREE.MeshStandardMaterial({ color: 0x6f6a54, roughness: 0.9 });
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x3b3528, roughness: 0.92 });
    const pouchMat = new THREE.MeshStandardMaterial({ color: 0x5c5846, roughness: 0.9 });

    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.52, 0.22), packMat);
    pack.position.set(0, 1.21, -0.22);
    pack.castShadow = true;
    bodyPivot.add(pack);

    // Twin vertical exterior pockets
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.08), pouchMat);
    pL.position.set(-0.095, 1.18, -0.34);
    const pR = pL.clone();
    pR.position.x = 0.095;
    bodyPivot.add(pL, pR);

    // Horizontal MOLLE webbing straps
    for (const sy of [1.05, 1.18, 1.31]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.032, 0.29), strapMat);
      strap.position.set(0, sy, -0.24);
      bodyPivot.add(strap);
    }

    // Shoulder harness straps wrapping front of jacket
    for (const sx of [-0.14, 0.14]) {
      const hs = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.42, 0.04), strapMat);
      hs.position.set(sx, 1.29, 0.145);
      bodyPivot.add(hs);
    }

    // Rolled sleeping mat / bedroll on top
    const bedroll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.42, 10),
      new THREE.MeshStandardMaterial({ color: 0x3b4d3f, roughness: 0.92 })
    );
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 1.5, -0.22);
    bodyPivot.add(bedroll);

    // Clipped utility carabiner + subtle lantern indicator
    const clip = new THREE.Mesh(
      new THREE.TorusGeometry(0.032, 0.008, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0xc2c8ce, metalness: 0.85, roughness: 0.25 })
    );
    clip.position.set(0.14, 1.13, -0.39);
    bodyPivot.add(clip);

    const lantern = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.08, 0.04),
      new THREE.MeshBasicMaterial({ color: 0xffd27a })
    );
    lantern.position.set(0.14, 1.07, -0.39);
    bodyPivot.add(lantern);

    // Side-slung rolled glove/gear pouch & axe/bat holster shaft
    const sideGear = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.11), strapMat);
    sideGear.position.set(-0.22, 1.08, -0.24);
    bodyPivot.add(sideGear);
  }

  // Head pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.5, 0);
  bodyPivot.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.085, 0.12, 8), skinMat);
  neck.position.y = 0.03;
  headPivot.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), skinMat);
  head.scale.set(0.92, 1.08, 0.96);
  head.position.y = 0.2;
  head.castShadow = true;
  headPivot.add(head);

  // Hair / helmet
  if (!isZombie || !isBoss) {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    hair.scale.set(0.95, 1.0, 1.02);
    hair.position.set(0, 0.225, -0.01);
    headPivot.add(hair);
  }
  if (hasPonytail) {
    const pony = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.025, 0.26, 8), hairMat);
    pony.position.set(0, 0.14, -0.17);
    pony.rotation.x = 0.35;
    headPivot.add(pony);
  }
  if (isBoss) {
    const horns = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 6), accentMat);
    horns.position.set(-0.11, 0.38, 0.02);
    horns.rotation.z = 0.35;
    const horns2 = horns.clone();
    horns2.position.x = 0.11;
    horns2.rotation.z = -0.35;
    headPivot.add(horns, horns2);
  }

  // Hollow dark eye sockets for zombies (like ref3!)
  if (isZombie) {
    const socketMat = new THREE.MeshBasicMaterial({ color: 0x0b0c0d });
    const sL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), socketMat);
    sL.position.set(-0.055, 0.215, 0.118);
    const sR = sL.clone();
    sR.position.x = 0.055;
    headPivot.add(sL, sR);
  }
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(isZombie ? 0.016 : 0.02, 6, 6), eyeMat);
  leftEye.position.set(-0.055, 0.215, 0.135);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.055;
  headPivot.add(leftEye, rightEye);

  // Tapered organic arms
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.29, 1.44, 0);
  bodyPivot.add(leftArmPivot);
  const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(isZombie ? 0.058 : 0.068, isZombie ? 0.048 : 0.058, 0.34, 8), clothMat);
  lUpper.position.y = -0.16;
  lUpper.castShadow = true;
  const lFore = new THREE.Mesh(new THREE.CylinderGeometry(isZombie ? 0.046 : 0.054, isZombie ? 0.038 : 0.044, 0.32, 8), skinMat);
  lFore.position.set(0, -0.44, 0.02);
  leftArmPivot.add(lUpper, lFore);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.29, 1.44, 0);
  bodyPivot.add(rightArmPivot);
  const rUpper = new THREE.Mesh(new THREE.CylinderGeometry(isZombie ? 0.058 : 0.068, isZombie ? 0.048 : 0.058, 0.34, 8), clothMat);
  rUpper.position.y = -0.16;
  rUpper.castShadow = true;
  const rFore = new THREE.Mesh(new THREE.CylinderGeometry(isZombie ? 0.046 : 0.054, isZombie ? 0.038 : 0.044, 0.32, 8), skinMat);
  rFore.position.set(0, -0.44, 0.02);
  rightArmPivot.add(rUpper, rFore);

  // Weapon mount for human characters
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.54, 0.12);
  rightArmPivot.add(weaponMount);

  const weaponMeshes = {};
  if (!isZombie) {
    for (const wid of ['bat', 'knife', 'pistol', 'shotgun', 'rifle']) {
      const wm = makeWeaponModel(wid);
      wm.visible = false;
      weaponMount.add(wm);
      weaponMeshes[wid] = wm;
    }
  }

  // Tapered organic legs + rugged boots
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.12, 0.84, 0);
  bodyPivot.add(leftLegPivot);
  const lThigh = new THREE.Mesh(new THREE.CylinderGeometry(isZombie ? 0.072 : 0.088, isZombie ? 0.058 : 0.072, 0.42, 8), pantsMat);
  lThigh.position.y = -0.2;
  lThigh.castShadow = true;
  const lShin = new THREE.Mesh(new THREE.CylinderGeometry(isZombie ? 0.056 : 0.068, isZombie ? 0.048 : 0.056, 0.36, 8), pantsMat);
  lShin.position.y = -0.54;
  const lBoot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.25), bootMat);
  lBoot.position.set(0, -0.78, 0.04);
  leftLegPivot.add(lThigh, lShin, lBoot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.12, 0.84, 0);
  bodyPivot.add(rightLegPivot);
  const rThigh = new THREE.Mesh(new THREE.CylinderGeometry(isZombie ? 0.072 : 0.088, isZombie ? 0.058 : 0.072, 0.42, 8), pantsMat);
  rThigh.position.y = -0.2;
  rThigh.castShadow = true;
  const rShin = new THREE.Mesh(new THREE.CylinderGeometry(isZombie ? 0.056 : 0.068, isZombie ? 0.048 : 0.056, 0.36, 8), pantsMat);
  rShin.position.y = -0.54;
  const rBoot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.25), bootMat);
  rBoot.position.set(0, -0.78, 0.04);
  rightLegPivot.add(rThigh, rShin, rBoot);

  return {
    root,
    bodyPivot,
    headPivot,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    weaponMount,
    weaponMeshes,
    head,
    torso,
    materials: [skinMat, clothMat, pantsMat, accentMat]
  };
}

export function animateHumanRig(rig, { speed = 0, time = 0, weaponId = 'bat', attackProgress = 0, isGrounded = true, aimPitch = 0 }) {
  const moving = speed > 0.2;
  const sprint = speed > 5.0;
  const freq = sprint ? 11.5 : 7.5;
  const swing = moving ? Math.sin(time * freq) * (sprint ? 0.78 : 0.48) : 0;

  if (isGrounded) {
    rig.leftLegPivot.rotation.x = swing;
    rig.rightLegPivot.rotation.x = -swing;
  } else {
    rig.leftLegPivot.rotation.x = -0.35;
    rig.rightLegPivot.rotation.x = 0.28;
  }

  rig.bodyPivot.position.y = moving ? Math.abs(Math.cos(time * freq)) * (sprint ? 0.08 : 0.045) : Math.sin(time * 2.2) * 0.015;
  rig.bodyPivot.rotation.x = moving ? (sprint ? 0.16 : 0.06) : 0;
  rig.headPivot.rotation.x = aimPitch * 0.35;

  const isGun = weaponId === 'pistol' || weaponId === 'shotgun' || weaponId === 'rifle';
  if (isGun) {
    rig.rightArmPivot.rotation.x = -Math.PI * 0.48 + aimPitch * 0.7 - attackProgress * 0.22;
    rig.rightArmPivot.rotation.z = -0.05;
    rig.leftArmPivot.rotation.x = -Math.PI * 0.42 + aimPitch * 0.65 - attackProgress * 0.14;
    rig.leftArmPivot.rotation.z = 0.24;
  } else {
    rig.leftArmPivot.rotation.x = -swing * 0.75;
    rig.leftArmPivot.rotation.z = 0.05;
    if (attackProgress > 0) {
      const arc = Math.sin(attackProgress * Math.PI);
      rig.rightArmPivot.rotation.x = -0.5 - arc * 1.45;
      rig.rightArmPivot.rotation.y = weaponId === 'bat' ? -0.8 + arc * 1.7 : 0.2;
      rig.rightArmPivot.rotation.z = weaponId === 'bat' ? -0.45 : 0;
    } else {
      rig.rightArmPivot.rotation.x = -0.22 + swing * 0.35;
      rig.rightArmPivot.rotation.y = 0;
      rig.rightArmPivot.rotation.z = -0.08;
    }
  }
}

export function animateZombieRig(rig, { state = 'patrol', speed = 0, time = 0, attackProgress = 0, stagger = 0, type = 'normal' }) {
  const isRunner = type === 'runner';
  const freq = isRunner ? 12 : state === 'chase' ? 6.8 : 3.2;
  const amp = speed > 0.2 ? (isRunner ? 0.85 : 0.46) : 0.04;
  const walk = Math.sin(time * freq) * amp;

  rig.leftLegPivot.rotation.x = walk;
  rig.rightLegPivot.rotation.x = -walk;
  rig.bodyPivot.position.y = speed > 0.2 ? Math.abs(Math.cos(time * freq)) * 0.06 : 0;

  if (state === 'scream') {
    rig.bodyPivot.rotation.x = -0.28;
    rig.headPivot.rotation.x = -0.55 + Math.sin(time * 28) * 0.08;
    rig.leftArmPivot.rotation.x = -1.9;
    rig.leftArmPivot.rotation.z = -0.55;
    rig.rightArmPivot.rotation.x = -1.9;
    rig.rightArmPivot.rotation.z = 0.55;
    return;
  }

  const hunch = isRunner ? 0.34 : 0.16;
  rig.bodyPivot.rotation.x = hunch - stagger * 0.45;
  rig.bodyPivot.rotation.z = Math.sin(time * freq * 0.5) * (speed > 0.2 ? 0.09 : 0.02);
  rig.headPivot.rotation.z = Math.sin(time * 2.1) * 0.16;
  rig.headPivot.rotation.x = isRunner ? -0.25 : 0.08;

  if (attackProgress > 0) {
    const slash = Math.sin(attackProgress * Math.PI);
    rig.leftArmPivot.rotation.x = -1.3 - slash * 0.85;
    rig.rightArmPivot.rotation.x = -1.4 - slash * 0.85;
    rig.bodyPivot.rotation.x += slash * 0.22;
  } else if (state === 'chase' || state === 'investigate') {
    rig.leftArmPivot.rotation.x = -1.35 + Math.sin(time * freq) * 0.22;
    rig.rightArmPivot.rotation.x = -1.28 - Math.sin(time * freq) * 0.22;
    rig.leftArmPivot.rotation.z = -0.06;
    rig.rightArmPivot.rotation.z = 0.06;
  } else {
    rig.leftArmPivot.rotation.x = -0.45 + walk * 0.4;
    rig.rightArmPivot.rotation.x = -0.55 - walk * 0.4;
    rig.leftArmPivot.rotation.z = 0;
    rig.rightArmPivot.rotation.z = 0;
  }
}
