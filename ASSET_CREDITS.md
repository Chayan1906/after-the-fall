# ASSET CREDITS — AFTER THE FALL

Every 3D model, texture map, and HDRI sky environment in **AFTER THE FALL** is stored locally in `public/assets/` (no broken hotlinks) and sourced from permitted open-license libraries.

## 1. Rigged Characters & Animations

| File | Asset / Origin | Source | License |
|---|---|---|---|
| `characters/aryan_soldier.glb` | `Soldier.glb` (rigged male with `Idle`, `Walk`, `Run` clips) | Three.js official examples (`mrdoob/three.js`, originally Mixamo sample) | MIT License |
| `characters/npc_elena.glb` | Modular Women — `Soldier.glb` | Quaternius (via `trebeljahr/quaternius-showcase`) | CC0 1.0 Public Domain |
| `characters/npc_mira.glb` | Modular Women — `Casual.glb` | Quaternius | CC0 1.0 Public Domain |
| `characters/npc_marcus.glb` | Modular Men — `Swat.glb` | Quaternius | CC0 1.0 Public Domain |
| `characters/npc_rao.glb` | Modular Men — `Suit.glb` | Quaternius | CC0 1.0 Public Domain |
| `zombies/zombie_normal.glb` | Modular Men — `Casual.glb` (re-tinted/animated as Infected) | Quaternius | CC0 1.0 Public Domain |
| `zombies/zombie_runner.glb` | Modular Men — `Punk.glb` (re-tinted/animated as Runner) | Quaternius | CC0 1.0 Public Domain |
| `zombies/zombie_worker.glb` | Modular Men — `Worker.glb` (re-tinted/animated as Screamer/Tank) | Quaternius | CC0 1.0 Public Domain |

## 2. 3D Weapons & Survival Props (CC0)

All hosted locally in `public/assets/weapons/` and `public/assets/environments/`:
- **Survival Pack** (Quaternius, CC0): `Knife.glb`, `Pistol_1.glb`, `Shotgun_1.glb`, `Axe.glb`, `Backpack.glb`, `FirstAidKit.glb`, `Radio.glb`, `Tent.glb`, `Bonfire.glb`, `PropaneTank.glb`, `GasCan.glb`, `Trashcan.glb`, `WaterBottle_1.glb`
- **Modular Sci-Fi Guns Pack** (Quaternius, CC0): `AR_1.glb`
- **Street Pack** (Quaternius, CC0): `Streetlight_Single.glb`, `Sign_Stop.glb`
- **Buildings Pack 2** (Quaternius, CC0): `Building1_Large.glb`, `Building2_Large.glb`, `Building3_Big.glb`
- **House Interior Pack** (Quaternius, CC0): `Bed_Single.glb`, `Bookshelf.glb`, `Chair_1.glb`
- **Nature Pack** (Quaternius, CC0): `PineTree_1.glb`, `PineTree_2.glb`, `Bush_1.glb`, `BirchTree_Dead_1.glb`
- **Tank Pack** (Quaternius, CC0): `Tank.glb`

## 3. Photorealistic 1K Hero Props (Poly Haven — CC0)

Hosted in `public/assets/models_ph/`:
- `old_military_crate` (`crate_military/`)
- `barrel_stove` (`barrel_stove/`)
- `tool_cart` (`tool_cart/`)
- `covered_car` (`covered_car/`)
- `trashbag` (`trashbag/`)
- `barrel_03` (`barrel_03/`)

## 4. Real PBR Textures (Diffuse + Normal + Roughness, 1K) & HDRI (Poly Haven — CC0)

Hosted in `public/assets/textures/`:
- `asphalt_02` (`asphalt_*.jpg`)
- `concrete_moss` (`concrete_*.jpg`)
- `damaged_plaster` (`plaster_*.jpg`)
- `mossy_brick` (`brick_*.jpg`)
- `rust_coarse_01` (`rust_*.jpg`)
- `wood_planks_dirt` (`wood_*.jpg`)
- `blue_floor_tiles_01` (`tile_*.jpg`)
- `chipped_concrete` (`tunnel_*.jpg`)
- `cloudy_vondelpark_1k.hdr` (`env_overcast.hdr`)

## 5. Audio & Supplemental Procedural Graphics
- **Soundscape, Music, Weapons, Zombie Vocalizations, Rain, Wind & Radio Static**: 100% original procedural synthesis via the browser **Web Audio API** (`src/audio/AudioManager.js`), with optional spatial panning. Zero third-party copyrighted audio.
- **UI Icons, EXIT Sign, Ivy Curtains, Blood Decals, Road Stripes**: Original procedural Canvas assets generated locally (`src/utils/textures.js`).
