export const GAME_VERSION = '1.0.0';
export const SAVE_KEY = 'after_the_fall_save_v1';
export const SETTINGS_KEY = 'after_the_fall_settings_v1';

export const WORLD_HALF_SIZE = 112;
export const PLAYER_RADIUS = 0.42;
export const PLAYER_HEIGHT = 1.78;
export const GRAVITY = 22.0;

export const QUALITY_PRESETS = {
  low: {
    label: 'Low',
    maxPixelRatio: 1.0,
    shadows: false,
    shadowMapSize: 512,
    rainCount: 450,
    dustCount: 160,
    maxActiveZombies: 16,
    viewDistance: 120,
    antialias: false
  },
  medium: {
    label: 'Medium',
    maxPixelRatio: 1.5,
    shadows: true,
    shadowMapSize: 1024,
    rainCount: 1100,
    dustCount: 300,
    maxActiveZombies: 26,
    viewDistance: 165,
    antialias: true
  },
  high: {
    label: 'High',
    maxPixelRatio: 2.0,
    shadows: true,
    shadowMapSize: 2048,
    rainCount: 2000,
    dustCount: 480,
    maxActiveZombies: 36,
    viewDistance: 210,
    antialias: true
  }
};

export const DEFAULT_SETTINGS = {
  quality: 'medium',
  masterVolume: 0.75,
  musicVolume: 0.5,
  sfxVolume: 0.85,
  mouseSensitivity: 1.0,
  cameraDistance: 3.6,
  invertY: false,
  autoSave: true,
  showFps: false,
  subtitles: true,
  dayNightEnabled: true
};

export const INVENTORY_SIZE = 20;

export const ZONES = [
  { id: 'hospital', name: 'St. Jude Hospital', xMin: -84, xMax: -36, zMin: 34, zMax: 84, color: '#2b4a4e' },
  { id: 'shopping', name: 'Shopping District', xMin: -36, xMax: -10, zMin: 30, zMax: 56, color: '#45384a' },
  { id: 'parking', name: 'Parking Area', xMin: 10, xMax: 38, zMin: 28, zMax: 56, color: '#33363b' },
  { id: 'police', name: 'Police Station', xMin: 40, xMax: 82, zMin: 46, zMax: 82, color: '#2b3a54' },
  { id: 'city', name: 'Dead City Centre', xMin: -36, xMax: 36, zMin: -22, zMax: 76, color: '#2c3036' },
  { id: 'radio', name: 'Radio Outpost', xMin: -84, xMax: -38, zMin: -26, zMax: 16, color: '#4a3d2b' },
  { id: 'shelter', name: 'Mercy Haven Shelter', xMin: 36, xMax: 86, zMin: -8, zMax: 44, color: '#3b4a30' },
  { id: 'tunnel', name: 'Subway Tunnel', xMin: -54, xMax: -20, zMin: -66, zMax: -22, color: '#20242c' },
  { id: 'lab', name: 'Helios Bio-Lab', xMin: -82, xMax: -20, zMin: -98, zMax: -60, color: '#3e2948' },
  { id: 'checkpoint', name: 'Military Checkpoint', xMin: -20, xMax: 32, zMin: -58, zMax: -22, color: '#47432a' },
  { id: 'facility', name: 'Sector 9 Facility', xMin: 30, xMax: 92, zMin: -98, zMax: -46, color: '#542a2a' }
];

export const WEAPON_ORDER = ['bat', 'knife', 'pistol', 'shotgun', 'rifle'];

export const WEAPONS = {
  bat: {
    id: 'bat',
    slot: 1,
    name: 'Wooden Bat',
    shortName: 'BAT',
    type: 'melee',
    damage: 34,
    reinforcedDamage: 52,
    range: 2.75,
    arc: 1.35,
    fireRate: 0.62,
    staminaCost: 14,
    noiseRadius: 9,
    headshotMult: 1.35,
    knockback: 7.5,
    cameraKick: 0.03,
    durabilityMax: 100,
    durabilityLoss: 3.5,
    ammoType: null,
    magSize: 0,
    reloadTime: 0,
    pellets: 1,
    spread: 0
  },
  knife: {
    id: 'knife',
    slot: 2,
    name: 'Combat Knife',
    shortName: 'KNIFE',
    type: 'melee',
    damage: 24,
    range: 2.1,
    arc: 1.05,
    fireRate: 0.34,
    staminaCost: 8,
    noiseRadius: 4,
    headshotMult: 1.5,
    knockback: 3.5,
    cameraKick: 0.015,
    durabilityMax: 100,
    durabilityLoss: 2.0,
    ammoType: null,
    magSize: 0,
    reloadTime: 0,
    pellets: 1,
    spread: 0
  },
  pistol: {
    id: 'pistol',
    slot: 3,
    name: 'M9 Service Pistol',
    shortName: 'PISTOL',
    type: 'firearm',
    damage: 32,
    range: 52,
    fireRate: 0.28,
    staminaCost: 0,
    noiseRadius: 34,
    headshotMult: 2.1,
    knockback: 3.2,
    cameraKick: 0.038,
    durabilityMax: 100,
    durabilityLoss: 0.9,
    ammoType: 'ammo_9mm',
    magSize: 12,
    reloadTime: 1.35,
    pellets: 1,
    spread: 0.018
  },
  shotgun: {
    id: 'shotgun',
    slot: 4,
    name: 'Tactical Shotgun',
    shortName: 'SHOTGUN',
    type: 'firearm',
    damage: 19,
    range: 26,
    fireRate: 0.88,
    staminaCost: 0,
    noiseRadius: 52,
    headshotMult: 1.65,
    knockback: 9.5,
    cameraKick: 0.085,
    durabilityMax: 100,
    durabilityLoss: 1.8,
    ammoType: 'ammo_shell',
    magSize: 6,
    reloadTime: 1.85,
    pellets: 7,
    spread: 0.075
  },
  rifle: {
    id: 'rifle',
    slot: 5,
    name: 'MK-18 Carbine',
    shortName: 'RIFLE',
    type: 'firearm',
    damage: 38,
    range: 72,
    fireRate: 0.14,
    staminaCost: 0,
    noiseRadius: 56,
    headshotMult: 2.2,
    knockback: 4.0,
    cameraKick: 0.044,
    durabilityMax: 100,
    durabilityLoss: 1.0,
    ammoType: 'ammo_556',
    magSize: 24,
    reloadTime: 1.9,
    pellets: 1,
    spread: 0.022
  }
};

export const ITEMS = {
  bandage: {
    id: 'bandage',
    name: 'Sterile Bandage',
    category: 'medical',
    maxStack: 8,
    icon: '+',
    color: '#d96b6b',
    description: 'Stops bleeding and restores 30 Health.',
    use: { health: 30 }
  },
  medkit: {
    id: 'medkit',
    name: 'Field Medkit',
    category: 'medical',
    maxStack: 4,
    icon: '✚',
    color: '#e04f4f',
    description: 'Comprehensive trauma kit. Restores 70 Health and 20 Stamina.',
    use: { health: 70, stamina: 20 }
  },
  canned_food: {
    id: 'canned_food',
    name: 'Canned Rations',
    category: 'food',
    maxStack: 6,
    icon: '▣',
    color: '#d49a4a',
    description: 'Preserved stew from before the collapse. Restores 38 Hunger and 10 Health.',
    use: { hunger: 38, health: 10 }
  },
  protein_bar: {
    id: 'protein_bar',
    name: 'Energy Bar',
    category: 'food',
    maxStack: 8,
    icon: '▬',
    color: '#e0b35e',
    description: 'Quick calories for long runs. Restores 22 Hunger and 25 Stamina.',
    use: { hunger: 22, stamina: 25 }
  },
  water_bottle: {
    id: 'water_bottle',
    name: 'Clean Water',
    category: 'drink',
    maxStack: 6,
    icon: '◆',
    color: '#5ca9e6',
    description: 'Filtered drinking water. Restores 42 Hydration and 15 Stamina.',
    use: { hydration: 42, stamina: 15 }
  },
  dirty_water: {
    id: 'dirty_water',
    name: 'Murky Water',
    category: 'drink',
    maxStack: 6,
    icon: '◇',
    color: '#7e998c',
    description: 'Untreated water. Restores 20 Hydration, slightly hurts Health (-5). Better purified!',
    use: { hydration: 20, health: -5 }
  },
  ammo_9mm: {
    id: 'ammo_9mm',
    name: '9mm Rounds',
    category: 'ammo',
    maxStack: 120,
    icon: '•',
    color: '#c9b47a',
    description: 'Standard handgun ammunition for the M9 Service Pistol.'
  },
  ammo_shell: {
    id: 'ammo_shell',
    name: '12-Gauge Shells',
    category: 'ammo',
    maxStack: 48,
    icon: '▮',
    color: '#c95c48',
    description: 'Buckshot shells for the Tactical Shotgun. Devastating at close range.'
  },
  ammo_556: {
    id: 'ammo_556',
    name: '5.56mm Cartridges',
    category: 'ammo',
    maxStack: 150,
    icon: '∣',
    color: '#a8b86a',
    description: 'Military rifle rounds for the MK-18 Carbine.'
  },
  cloth: {
    id: 'cloth',
    name: 'Cloth Scrap',
    category: 'material',
    maxStack: 20,
    icon: '≋',
    color: '#cfc9bc',
    description: 'Torn fabric useful for bandages and makeshift repairs.'
  },
  alcohol: {
    id: 'alcohol',
    name: 'Antiseptic Alcohol',
    category: 'material',
    maxStack: 12,
    icon: '⚗',
    color: '#8fd1c4',
    description: 'Disinfectant used to craft medical supplies and purify water.'
  },
  scrap_metal: {
    id: 'scrap_metal',
    name: 'Scrap Metal',
    category: 'material',
    maxStack: 24,
    icon: '⛭',
    color: '#9aa4ad',
    description: 'Salvaged metal pieces for reinforcing weapons and crafting ammo.'
  },
  gunpowder: {
    id: 'gunpowder',
    name: 'Gunpowder',
    category: 'material',
    maxStack: 24,
    icon: '∴',
    color: '#78726c',
    description: 'Explosive propellant salvaged from old munitions. Craft ammo.'
  },
  battery: {
    id: 'battery',
    name: 'Power Cell',
    category: 'material',
    maxStack: 10,
    icon: '⚡',
    color: '#e6d364',
    description: 'High-capacity cell used to power radios and emergency gear.'
  },
  keycard_lab: {
    id: 'keycard_lab',
    name: 'Helios Keycard',
    category: 'key',
    maxStack: 1,
    icon: '⌸',
    color: '#b57ee6',
    description: 'Level-3 clearance card opening the Helios Bio-Lab containment doors.'
  },
  keycard_s9: {
    id: 'keycard_s9',
    name: 'Sector 9 Override',
    category: 'key',
    maxStack: 1,
    icon: '⌺',
    color: '#e65b4c',
    description: 'Military authorization chip for the Sector 9 quarantine vault.'
  },
  serum_data: {
    id: 'serum_data',
    name: 'Vesper Drive',
    category: 'key',
    maxStack: 1,
    icon: '⟠',
    color: '#5de0c8',
    description: 'Encrypted research drive containing the origin of the 2031 outbreak.'
  },
  stim_shot: {
    id: 'stim_shot',
    name: 'Adrenaline Stim',
    category: 'medical',
    maxStack: 4,
    icon: '▲',
    color: '#63e69e',
    description: 'Emergency combat injector. Restores 100 Stamina and 25 Health.',
    use: { stamina: 100, health: 25 }
  },
  repair_kit: {
    id: 'repair_kit',
    name: 'Weapon Repair Kit',
    category: 'utility',
    maxStack: 4,
    icon: '⚒',
    color: '#b0b8c2',
    description: 'Restores 60% durability to your currently equipped weapon.',
    use: { repair: 60 }
  }
};

export const CRAFTING_RECIPES = [
  {
    id: 'craft_bandage',
    name: 'Sterile Bandage',
    result: { id: 'bandage', qty: 2 },
    ingredients: [
      { id: 'cloth', qty: 2 },
      { id: 'alcohol', qty: 1 }
    ],
    desc: 'Craft 2 bandages from cloth and antiseptic.'
  },
  {
    id: 'craft_medkit',
    name: 'Field Medkit',
    result: { id: 'medkit', qty: 1 },
    ingredients: [
      { id: 'bandage', qty: 2 },
      { id: 'alcohol', qty: 1 },
      { id: 'cloth', qty: 1 }
    ],
    desc: 'Combine bandages and disinfectant into a full trauma kit.'
  },
  {
    id: 'craft_water',
    name: 'Clean Water',
    result: { id: 'water_bottle', qty: 1 },
    ingredients: [
      { id: 'dirty_water', qty: 1 },
      { id: 'alcohol', qty: 1 }
    ],
    desc: 'Purify murky water into safe drinking water.'
  },
  {
    id: 'craft_9mm',
    name: '9mm Rounds (×12)',
    result: { id: 'ammo_9mm', qty: 12 },
    ingredients: [
      { id: 'scrap_metal', qty: 2 },
      { id: 'gunpowder', qty: 2 }
    ],
    desc: 'Hand-load a dozen 9mm handgun rounds.'
  },
  {
    id: 'craft_shells',
    name: '12-Gauge Shells (×6)',
    result: { id: 'ammo_shell', qty: 6 },
    ingredients: [
      { id: 'scrap_metal', qty: 3 },
      { id: 'gunpowder', qty: 3 }
    ],
    desc: 'Pack six buckshot shells for close-quarters defense.'
  },
  {
    id: 'craft_556',
    name: '5.56mm Rounds (×18)',
    result: { id: 'ammo_556', qty: 18 },
    ingredients: [
      { id: 'scrap_metal', qty: 3 },
      { id: 'gunpowder', qty: 4 }
    ],
    desc: 'Assemble military-grade carbine ammunition.'
  },
  {
    id: 'craft_repair',
    name: 'Weapon Repair Kit',
    result: { id: 'repair_kit', qty: 1 },
    ingredients: [
      { id: 'scrap_metal', qty: 3 },
      { id: 'cloth', qty: 2 }
    ],
    desc: 'Field maintenance kit to restore equipped weapon durability.'
  },
  {
    id: 'craft_reinforce_bat',
    name: 'Reinforce Wooden Bat',
    special: 'reinforce_bat',
    ingredients: [
      { id: 'scrap_metal', qty: 4 },
      { id: 'cloth', qty: 1 }
    ],
    desc: 'Bolt metal plates onto your bat (+53% damage, repairs fully).'
  }
];

export const ZOMBIE_TYPES = {
  normal: {
    id: 'normal',
    name: 'Infected',
    hp: 75,
    speed: 2.85,
    patrolSpeed: 1.05,
    detectRange: 17,
    hearRange: 22,
    attackRange: 1.6,
    attackDamage: 12,
    attackCooldown: 1.35,
    radius: 0.45,
    height: 1.78,
    scale: 1.0,
    skinColor: 0x5c695b,
    clothColor: 0x3b3835,
    accentColor: 0x73322c,
    eyeColor: 0xc2d47b
  },
  runner: {
    id: 'runner',
    name: 'Runner',
    hp: 58,
    speed: 5.55,
    patrolSpeed: 1.7,
    detectRange: 22,
    hearRange: 28,
    attackRange: 1.55,
    attackDamage: 10,
    attackCooldown: 0.85,
    radius: 0.4,
    height: 1.74,
    scale: 0.96,
    skinColor: 0x6e5c56,
    clothColor: 0x4b2a2a,
    accentColor: 0x992b24,
    eyeColor: 0xffc857
  },
  tank: {
    id: 'tank',
    name: 'Brute Tank',
    hp: 260,
    speed: 2.35,
    patrolSpeed: 0.9,
    detectRange: 19,
    hearRange: 25,
    attackRange: 2.2,
    attackDamage: 28,
    attackCooldown: 1.85,
    radius: 0.82,
    height: 2.38,
    scale: 1.36,
    skinColor: 0x4b524b,
    clothColor: 0x26292e,
    accentColor: 0x6e231e,
    eyeColor: 0xff5a36
  },
  screamer: {
    id: 'screamer',
    name: 'Screamer',
    hp: 65,
    speed: 3.15,
    patrolSpeed: 1.15,
    detectRange: 24,
    hearRange: 24,
    attackRange: 1.5,
    attackDamage: 9,
    attackCooldown: 1.3,
    screamRadius: 42,
    screamCooldown: 11,
    radius: 0.42,
    height: 1.76,
    scale: 0.98,
    skinColor: 0x7a7e6e,
    clothColor: 0x3b4852,
    accentColor: 0xa84336,
    eyeColor: 0xffea70
  },
  special_warden: {
    id: 'special_warden',
    name: 'The Warden',
    isBoss: true,
    hp: 420,
    speed: 3.65,
    patrolSpeed: 1.2,
    detectRange: 28,
    hearRange: 36,
    attackRange: 2.35,
    attackDamage: 26,
    attackCooldown: 1.45,
    screamRadius: 32,
    screamCooldown: 14,
    radius: 0.85,
    height: 2.48,
    scale: 1.42,
    skinColor: 0x444f54,
    clothColor: 0x1d262b,
    accentColor: 0xc93b2e,
    eyeColor: 0xff3b30
  },
  special_apex: {
    id: 'special_apex',
    name: 'Specimen Apex',
    isBoss: true,
    hp: 620,
    speed: 4.15,
    patrolSpeed: 1.35,
    detectRange: 34,
    hearRange: 42,
    attackRange: 2.45,
    attackDamage: 30,
    attackCooldown: 1.3,
    screamRadius: 40,
    screamCooldown: 13,
    radius: 0.92,
    height: 2.65,
    scale: 1.52,
    skinColor: 0x382d3f,
    clothColor: 0x191820,
    accentColor: 0xe6416c,
    eyeColor: 0xff4fa3
  }
};
