import * as THREE from 'three';

export class Interactable {
  constructor(opts) {
    this.id = opts.id;
    this.type = opts.type; // loot | door | radio | terminal | note | npc | workbench | campfire | vault | weapon
    this.label = opts.label;
    this.pos = new THREE.Vector3(opts.x, opts.y || 0, opts.z);
    this.radius = opts.radius || 2.8;
    this.used = Boolean(opts.used);
    this.enabled = opts.enabled !== false;
    this.locked = Boolean(opts.locked);
    this.requiredKey = opts.requiredKey || null;
    this.loot = opts.loot || [];
    this.weaponId = opts.weaponId || null;
    this.weaponAmmo = opts.weaponAmmo || 0;
    this.noteId = opts.noteId || null;
    this.doorMesh = opts.doorMesh || null;
    this.doorBoxId = opts.doorBoxId || null;
    this.doorOpen = false;
    this.doorOpenOffset = opts.doorOpenOffset || new THREE.Vector3(0, 3.6, 0);
    this.doorClosedPos = opts.doorMesh ? opts.doorMesh.position.clone() : null;
    this.mesh = opts.mesh || null;
    this.glowMesh = opts.glowMesh || null;
    this.onInteract = opts.onInteract || null;
  }

  setDoorState(open, collision) {
    this.doorOpen = open;
    if (this.doorMesh && this.doorClosedPos) {
      if (open) {
        this.doorMesh.position.copy(this.doorClosedPos).add(this.doorOpenOffset);
      } else {
        this.doorMesh.position.copy(this.doorClosedPos);
      }
    }
    if (this.doorBoxId && collision) {
      collision.setBoxActive(this.doorBoxId, !open);
    }
  }

  getPromptText() {
    if (this.type === 'loot') return this.used ? '' : `[E] Search ${this.label}`;
    if (this.type === 'weapon') return this.used ? '' : `[E] Pick up ${this.label}`;
    if (this.type === 'note') return `[E] Read ${this.label}`;
    if (this.type === 'door') {
      if (this.locked) return `[E] ${this.label} (Locked)`;
      return this.doorOpen ? `[E] Close ${this.label}` : `[E] Open ${this.label}`;
    }
    return `[E] ${this.label}`;
  }
}

export function createLootCrateMesh(texLib, kind = 'supply') {
  const g = new THREE.Group();
  let mat;
  let w = 1.0, h = 0.65, d = 0.72;
  let glowColor = 0xe8b954;

  if (kind === 'medical') {
    mat = new THREE.MeshStandardMaterial({ color: 0xd9d9d4, roughness: 0.55 });
    w = 0.78; h = 0.58; d = 0.48;
    glowColor = 0xe85a4f;
  } else if (kind === 'military') {
    mat = new THREE.MeshStandardMaterial({ map: texLib.get('rustMetal'), color: 0x5c694e, roughness: 0.65, metalness: 0.4 });
    w = 1.25; h = 0.62; d = 0.65;
    glowColor = 0x8ac96b;
  } else if (kind === 'fridge' || kind === 'cabinet') {
    mat = new THREE.MeshStandardMaterial({ color: 0x6f7b7d, roughness: 0.45, metalness: 0.35 });
    w = 0.9; h = 1.45; d = 0.62;
    glowColor = 0x62b4e8;
  } else {
    mat = new THREE.MeshStandardMaterial({ map: texLib.get('wood'), roughness: 0.85 });
    glowColor = 0xe8b954;
  }

  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  box.position.y = h * 0.5;
  box.castShadow = true;
  box.receiveShadow = true;
  g.add(box);

  if (kind === 'medical') {
    const crossMat = new THREE.MeshBasicMaterial({ color: 0xc93830 });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.02), crossMat);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.02), crossMat);
    c1.position.set(0, h * 0.5, d * 0.5 + 0.01);
    c2.position.set(0, h * 0.5, d * 0.5 + 0.01);
    g.add(c1, c2);
  }

  // Subtle top beacon diamond so players can spot loot in moody lighting
  const glow = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.11, 0),
    new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.88 })
  );
  glow.position.y = h + 0.32;
  g.add(glow);

  return { group: g, glow };
}
