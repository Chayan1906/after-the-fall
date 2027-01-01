# AFTER THE FALL — 3D Browser Zombie Survival Game

A cinematic, story-driven third-person 3D survival horror game built with **Three.js**, **WebGL**, **HTML/CSS/JavaScript**, and **Web Audio API**.

Play directly in Chrome, Edge, Firefox, or Safari — **no downloads, no installs, no accounts required.**

## Controls
| Action | Desktop | Mobile |
|---|---|---|
| Move | `WASD` or Arrow keys | Left virtual joystick |
| Look Around | Mouse (click canvas to lock, or right-drag) | Drag right side of screen |
| Sprint | `Shift` | Push joystick all the way |
| Jump | `Space` | `JMP` button |
| Attack / Shoot | Left Mouse Button | `ATK` button |
| Reload | `R` | `RLD` button |
| Interact / Loot / Doors / Talk | `E` | `USE` button |
| Flashlight | `F` | — |
| Switch Weapon | `1`–`5` or Mouse Wheel | Inventory modal |
| Inventory & Crafting | `Tab` | `BAG` button |
| Pause / Save | `Esc` | `II` button |

## Story Campaign (6 Missions)
1. **The Awakening** — Escape St. Jude Hospital and learn survival basics.
2. **Dead Streets** — Scavenge the ruined, overgrown city streets.
3. **The Radio Signal** — Reach the communications tower and tune into 146.8 MHz.
4. **Last Survivors** — Help Elena, Marcus, and Dr. Rao defend Mercy Haven Shelter.
5. **The Hidden Truth** — Cross the dark subway tunnel into Helios Bio-Lab.
6. **Find Mira** — Push past the Military Checkpoint and Sector 9 to rescue Mira (3 endings based on your choices).

## Run Locally (Optional for Developers)
```bash
npm install
npm run dev
```

## Build for Static Hosting
```bash
npm run build
```
The compiled static site is generated in `dist/` with relative asset paths (`./`), ready for GitHub Pages, Cloudflare Pages, or Netlify.
