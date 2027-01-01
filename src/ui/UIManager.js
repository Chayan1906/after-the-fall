import { ITEMS, QUALITY_PRESETS, WEAPON_ORDER, WEAPONS } from '../config/constants.js';
import { dist2D, formatTime } from '../utils/math.js';
import { Minimap } from './Minimap.js';

export class UIManager {
  constructor(root, game) {
    this.root = root;
    this.game = game;
    this.minimap = new Minimap(148);
    this.selectedSlot = -1;
    this.inventoryTab = 'bag'; // bag | craft
    this.dialogueQueue = [];
    this.activeDialogue = null;
    this.dialogueTimer = 0;
    this.dialogueDoneCb = null;
    this.bannerTimer = 0;
    this.toastTimeout = null;
    this.hitMarkerTimer = 0;
    this.activeOverlay = 'none'; // none | main | pause | settings | credits | inventory | note | choice | gameover | ending
    this.previousOverlay = 'main';
    this.choiceCb = null;
    this._mobileWired = false;
    this._buildDOM();
  }

  _buildDOM() {
    this.root.innerHTML = `
      <!-- LOADING SCREEN -->
      <div id="loading-screen" class="screen-overlay visible">
        <div class="loading-box">
          <div class="brand-kicker">2031 // SURVIVAL HORROR</div>
          <h1 class="game-title">AFTER THE FALL</h1>
          <div class="loading-bar-wrap"><div id="loading-bar" class="loading-bar"></div></div>
          <div id="loading-status" class="loading-status">Initializing WebGL environment...</div>
        </div>
      </div>

      <!-- MAIN MENU -->
      <div id="main-menu" class="screen-overlay">
        <div class="menu-gradient"></div>
        <div class="menu-content">
          <div class="brand-kicker">ST. JUDE HOSPITAL • 2031</div>
          <h1 class="game-title main-logo">AFTER<br/><span>THE FALL</span></h1>
          <p class="menu-tagline">A virus took the world. A radio signal says Mira is still alive.</p>
          <div id="save-badge" class="save-badge hidden"></div>
          <div class="menu-buttons">
            <button id="btn-play" class="btn-primary">PLAY GAME</button>
            <button id="btn-continue" class="btn-secondary hidden">CONTINUE</button>
            <button id="btn-new-game" class="btn-secondary">NEW GAME</button>
            <button id="btn-settings" class="btn-ghost">SETTINGS</button>
            <button id="btn-credits" class="btn-ghost">CREDITS</button>
          </div>
          <div class="menu-footer">
            <span>WASD Move</span><span>Mouse Look</span><span>LMB Attack</span><span>E Interact</span><span>Tab Inventory</span>
          </div>
        </div>
      </div>

      <!-- IN-GAME HUD -->
      <div id="hud" class="hud hidden">
        <div class="hud-top-left">
          <div id="zone-label" class="zone-label">ST. JUDE HOSPITAL</div>
          <div id="mission-card" class="mission-card">
            <div id="mission-title" class="mission-title">MISSION 1 — THE AWAKENING</div>
            <div id="mission-objective" class="mission-objective">Search the hospital ward</div>
            <div id="mission-dist" class="mission-dist"></div>
          </div>
        </div>

        <div class="hud-top-center">
          <div id="compass-bar" class="compass-bar">
            <span id="compass-text">N</span>
          </div>
          <div id="boss-bar-wrap" class="boss-bar-wrap hidden">
            <div id="boss-name" class="boss-name">SPECIMEN APEX</div>
            <div class="boss-bar-bg"><div id="boss-bar-fill" class="boss-bar-fill"></div></div>
          </div>
        </div>

        <div class="hud-top-right">
          <div id="minimap-slot" class="minimap-slot"></div>
          <div class="hud-meta-row">
            <span id="clock-label">22:15</span>
            <span id="fps-label" class="hidden">60 FPS</span>
          </div>
          <div class="hud-quick-actions">
            <button id="hud-btn-light" class="hud-act-btn" type="button" title="Toggle Flashlight (F)">LIGHT [F]</button>
            <button id="hud-btn-bag" class="hud-act-btn" type="button" title="Inventory (Tab)">BAG [TAB]</button>
            <button id="hud-btn-pause" class="hud-act-btn" type="button" title="Pause (Esc)">PAUSE</button>
          </div>
        </div>

        <!-- Crosshair -->
        <div id="crosshair" class="crosshair">
          <span class="ch-dot"></span>
          <span id="hit-marker" class="hit-marker hidden"></span>
        </div>

        <!-- Reload arc -->
        <div id="reload-wrap" class="reload-wrap hidden">
          <div class="reload-label">RELOADING</div>
          <div class="reload-bg"><div id="reload-fill" class="reload-fill"></div></div>
        </div>

        <!-- Prompt & Toast -->
        <button id="interact-prompt" class="interact-prompt hidden" type="button"></button>
        <div id="toast-box" class="toast-box hidden"></div>

        <!-- Bottom Left Survival Bars -->
        <div class="hud-bottom-left">
          <div class="stat-row">
            <span class="stat-lbl">HP</span>
            <div class="bar-bg"><div id="bar-health" class="bar-fill hp"></div></div>
            <span id="val-health" class="stat-val">100</span>
          </div>
          <div class="stat-row">
            <span class="stat-lbl">STM</span>
            <div class="bar-bg thin"><div id="bar-stamina" class="bar-fill stm"></div></div>
            <span id="val-stamina" class="stat-val">100</span>
          </div>
          <div class="vitals-mini">
            <div class="vital-chip"><span class="v-icon">▣</span><div class="bar-bg mini"><div id="bar-hunger" class="bar-fill hng"></div></div></div>
            <div class="vital-chip"><span class="v-icon">◆</span><div class="bar-bg mini"><div id="bar-hydration" class="bar-fill hyd"></div></div></div>
          </div>
        </div>

        <!-- Bottom Right Weapon & Ammo -->
        <div class="hud-bottom-right">
          <div id="weapon-hotbar" class="weapon-hotbar"></div>
          <div class="weapon-card">
            <div class="weapon-info">
              <div id="weapon-name" class="weapon-name">WOODEN BAT</div>
              <div class="durability-row">
                <span>COND</span>
                <div class="bar-bg mini"><div id="bar-durability" class="bar-fill dur"></div></div>
              </div>
            </div>
            <div class="ammo-readout">
              <span id="ammo-mag" class="ammo-mag">∞</span>
              <span id="ammo-res" class="ammo-res"></span>
            </div>
          </div>
          <div class="quick-hint">[C] Crouch • [F] Light • [R] Reload • [Tab] Bag • [Esc] Pause</div>
        </div>

        <!-- Pointer lock nudge on desktop -->
        <div id="lock-hint" class="lock-hint hidden">Click game view to lock mouse look (or drag right-click)</div>
      </div>

      <!-- CINEMATIC BANNER & CUTSCENE -->
      <div id="cutscene-bars" class="cutscene-bars hidden">
        <div class="cine-bar top"></div>
        <div class="cine-bar bottom">
          <button id="btn-skip-cutscene" class="skip-cine-btn" type="button">SKIP CUTSCENE [SPACE]</button>
        </div>
      </div>
      <div id="banner-box" class="banner-box hidden">
        <div id="banner-kicker" class="banner-kicker"></div>
        <div id="banner-title" class="banner-title"></div>
      </div>

      <!-- DIALOGUE SUBTITLES -->
      <div id="dialogue-box" class="dialogue-box hidden">
        <div id="dialogue-speaker" class="dialogue-speaker"></div>
        <div id="dialogue-text" class="dialogue-text"></div>
      </div>

      <!-- INVENTORY & CRAFTING MODAL -->
      <div id="inventory-modal" class="modal-overlay hidden">
        <div class="modal-panel inventory-panel">
          <div class="modal-header">
            <div class="tab-group">
              <button id="tab-bag" class="tab-btn active">INVENTORY</button>
              <button id="tab-craft" class="tab-btn">CRAFTING</button>
            </div>
            <button id="btn-close-inv" class="btn-icon" aria-label="Close">✕</button>
          </div>

          <div id="bag-view" class="bag-view">
            <div class="inv-left">
              <div class="section-label">EQUIPMENT SLOTS</div>
              <div id="inv-weapons" class="inv-weapons"></div>
              <div class="section-label" style="margin-top:14px;">SURVIVAL PACK (20 SLOTS)</div>
              <div id="inv-grid" class="inv-grid"></div>
            </div>
            <div class="inv-right">
              <div id="inv-detail" class="inv-detail">
                <div class="empty-detail">Select an item to view details or use it.</div>
              </div>
              <div id="inv-stats-summary" class="inv-stats-summary"></div>
            </div>
          </div>

          <div id="craft-view" class="craft-view hidden">
            <div id="craft-list" class="craft-list"></div>
          </div>
        </div>
      </div>

      <!-- NOTE READER -->
      <div id="note-modal" class="modal-overlay hidden">
        <div class="modal-panel note-panel">
          <div id="note-meta" class="note-meta"></div>
          <h2 id="note-title" class="note-title"></h2>
          <pre id="note-body" class="note-body"></pre>
          <button id="btn-close-note" class="btn-primary">CLOSE NOTE</button>
        </div>
      </div>

      <!-- STORY CHOICE MODAL -->
      <div id="choice-modal" class="modal-overlay hidden">
        <div class="modal-panel choice-panel">
          <div class="brand-kicker">DECISION POINT</div>
          <h2 id="choice-title" class="modal-title"></h2>
          <p id="choice-prompt" class="choice-prompt"></p>
          <div id="choice-options" class="choice-options"></div>
        </div>
      </div>

      <!-- PAUSE MENU -->
      <div id="pause-menu" class="modal-overlay hidden">
        <div class="modal-panel small-panel">
          <div class="brand-kicker">GAME PAUSED</div>
          <h2 class="modal-title">AFTER THE FALL</h2>
          <div class="menu-buttons centered">
            <button id="btn-resume" class="btn-primary">RESUME</button>
            <button id="btn-save" class="btn-secondary">SAVE GAME</button>
            <button id="btn-pause-settings" class="btn-secondary">SETTINGS</button>
            <button id="btn-pause-main" class="btn-ghost">MAIN MENU</button>
          </div>
        </div>
      </div>

      <!-- SETTINGS MODAL -->
      <div id="settings-menu" class="modal-overlay hidden">
        <div class="modal-panel settings-panel">
          <div class="modal-header">
            <h2 class="modal-title">SETTINGS</h2>
            <button id="btn-close-settings" class="btn-icon" aria-label="Close">✕</button>
          </div>
          <div class="settings-grid">
            <label class="setting-row">
              <span>Graphics Quality</span>
              <select id="set-quality">
                <option value="low">Low (Fastest)</option>
                <option value="medium">Medium (Balanced)</option>
                <option value="high">High (Cinematic)</option>
              </select>
            </label>
            <label class="setting-row">
              <span>Master Volume</span>
              <input id="set-master" type="range" min="0" max="1" step="0.05" />
            </label>
            <label class="setting-row">
              <span>Music & Ambience</span>
              <input id="set-music" type="range" min="0" max="1" step="0.05" />
            </label>
            <label class="setting-row">
              <span>SFX Volume</span>
              <input id="set-sfx" type="range" min="0" max="1" step="0.05" />
            </label>
            <label class="setting-row">
              <span>Mouse Sensitivity</span>
              <input id="set-sens" type="range" min="0.4" max="2.2" step="0.1" />
            </label>
            <label class="setting-row">
              <span>Camera Distance</span>
              <input id="set-camdist" type="range" min="2.4" max="6.0" step="0.2" />
            </label>
            <label class="setting-row check-row">
              <span>Invert Camera Y</span>
              <input id="set-invert" type="checkbox" />
            </label>
            <label class="setting-row check-row">
              <span>Auto-Save Progress</span>
              <input id="set-autosave" type="checkbox" />
            </label>
            <label class="setting-row check-row">
              <span>Day/Night Cycle</span>
              <input id="set-daynight" type="checkbox" />
            </label>
            <label class="setting-row check-row">
              <span>Show FPS Counter</span>
              <input id="set-fps" type="checkbox" />
            </label>
          </div>
          <div style="margin-top:18px;display:flex;gap:10px;justify-content:flex-end;">
            <button id="btn-save-settings" class="btn-primary">APPLY & CLOSE</button>
          </div>
        </div>
      </div>

      <!-- CREDITS MODAL -->
      <div id="credits-menu" class="modal-overlay hidden">
        <div class="modal-panel small-panel">
          <div class="brand-kicker">AFTER THE FALL v1.0</div>
          <h2 class="modal-title">CREDITS</h2>
          <div class="credits-text">
            <p><strong>Direction, Story & Engineering</strong><br/>Built with Three.js, WebGL & Web Audio API</p>
            <p><strong>3D World & Procedural Assets</strong><br/>Custom Canvas PBR textures, articulated character rigs, dynamic rain & fog lighting</p>
            <p><strong>Audio Synthesis</strong><br/>100% original browser-synthesized horror soundscape, ambience & weapons</p>
            <p><strong>Controls</strong><br/>WASD Move • Mouse Look • Shift Sprint • Space Jump • LMB Attack • R Reload • E Interact • F Flashlight • 1-5 Weapons • Tab Inventory • Esc Pause</p>
          </div>
          <button id="btn-close-credits" class="btn-primary" style="width:100%;margin-top:14px;">BACK</button>
        </div>
      </div>

      <!-- GAME OVER -->
      <div id="gameover-screen" class="modal-overlay hidden">
        <div class="modal-panel small-panel">
          <div class="brand-kicker danger">YOU DID NOT SURVIVE</div>
          <h2 class="modal-title">FALLEN</h2>
          <p id="gameover-stats" class="choice-prompt"></p>
          <div class="menu-buttons centered">
            <button id="btn-retry" class="btn-primary">LOAD LAST SAVE</button>
            <button id="btn-go-new" class="btn-secondary">RESTART CAMPAIGN</button>
            <button id="btn-go-menu" class="btn-ghost">MAIN MENU</button>
          </div>
        </div>
      </div>

      <!-- ENDING SCREEN -->
      <div id="ending-screen" class="modal-overlay hidden">
        <div class="modal-panel ending-panel">
          <div id="ending-tag" class="brand-kicker">ENDING</div>
          <h2 id="ending-title" class="modal-title ending-title">HOPE REBORN</h2>
          <p id="ending-summary" class="ending-summary"></p>
          <div id="ending-stats" class="inv-stats-summary" style="margin:16px 0;"></div>
          <div class="menu-buttons centered">
            <button id="btn-end-new" class="btn-primary">PLAY AGAIN</button>
            <button id="btn-end-menu" class="btn-secondary">MAIN MENU</button>
          </div>
        </div>
      </div>

      <!-- MOBILE TOUCH CONTROLS -->
      <div id="mobile-controls" class="mobile-controls hidden">
        <div id="touch-joystick" class="touch-joystick">
          <div id="touch-knob" class="touch-knob"></div>
        </div>
        <div id="touch-look-zone" class="touch-look-zone"></div>
        <div class="touch-actions">
          <button id="touch-btn-fire" class="t-btn t-fire">ATK</button>
          <button id="touch-btn-interact" class="t-btn">USE</button>
          <button id="touch-btn-reload" class="t-btn">RLD</button>
          <button id="touch-btn-jump" class="t-btn">JMP</button>
          <button id="touch-btn-bag" class="t-btn">BAG</button>
          <button id="touch-btn-pause" class="t-btn t-sm">II</button>
        </div>
      </div>
    `;

    this.els = {
      loading: this.root.querySelector('#loading-screen'),
      loadingBar: this.root.querySelector('#loading-bar'),
      loadingStatus: this.root.querySelector('#loading-status'),
      mainMenu: this.root.querySelector('#main-menu'),
      saveBadge: this.root.querySelector('#save-badge'),
      btnContinue: this.root.querySelector('#btn-continue'),
      hud: this.root.querySelector('#hud'),
      zoneLabel: this.root.querySelector('#zone-label'),
      missionTitle: this.root.querySelector('#mission-title'),
      missionObj: this.root.querySelector('#mission-objective'),
      missionDist: this.root.querySelector('#mission-dist'),
      compassText: this.root.querySelector('#compass-text'),
      bossWrap: this.root.querySelector('#boss-bar-wrap'),
      bossName: this.root.querySelector('#boss-name'),
      bossFill: this.root.querySelector('#boss-bar-fill'),
      minimapSlot: this.root.querySelector('#minimap-slot'),
      clockLabel: this.root.querySelector('#clock-label'),
      fpsLabel: this.root.querySelector('#fps-label'),
      hitMarker: this.root.querySelector('#hit-marker'),
      reloadWrap: this.root.querySelector('#reload-wrap'),
      reloadFill: this.root.querySelector('#reload-fill'),
      interactPrompt: this.root.querySelector('#interact-prompt'),
      toast: this.root.querySelector('#toast-box'),
      barHealth: this.root.querySelector('#bar-health'),
      valHealth: this.root.querySelector('#val-health'),
      barStamina: this.root.querySelector('#bar-stamina'),
      valStamina: this.root.querySelector('#val-stamina'),
      barHunger: this.root.querySelector('#bar-hunger'),
      barHydration: this.root.querySelector('#bar-hydration'),
      weaponHotbar: this.root.querySelector('#weapon-hotbar'),
      weaponName: this.root.querySelector('#weapon-name'),
      barDurability: this.root.querySelector('#bar-durability'),
      ammoMag: this.root.querySelector('#ammo-mag'),
      ammoRes: this.root.querySelector('#ammo-res'),
      lockHint: this.root.querySelector('#lock-hint'),
      cineBars: this.root.querySelector('#cutscene-bars'),
      bannerBox: this.root.querySelector('#banner-box'),
      bannerKicker: this.root.querySelector('#banner-kicker'),
      bannerTitle: this.root.querySelector('#banner-title'),
      dialogueBox: this.root.querySelector('#dialogue-box'),
      dialogueSpeaker: this.root.querySelector('#dialogue-speaker'),
      dialogueText: this.root.querySelector('#dialogue-text'),
      invModal: this.root.querySelector('#inventory-modal'),
      bagView: this.root.querySelector('#bag-view'),
      craftView: this.root.querySelector('#craft-view'),
      invWeapons: this.root.querySelector('#inv-weapons'),
      invGrid: this.root.querySelector('#inv-grid'),
      invDetail: this.root.querySelector('#inv-detail'),
      invStats: this.root.querySelector('#inv-stats-summary'),
      craftList: this.root.querySelector('#craft-list'),
      noteModal: this.root.querySelector('#note-modal'),
      noteMeta: this.root.querySelector('#note-meta'),
      noteTitle: this.root.querySelector('#note-title'),
      noteBody: this.root.querySelector('#note-body'),
      choiceModal: this.root.querySelector('#choice-modal'),
      choiceTitle: this.root.querySelector('#choice-title'),
      choicePrompt: this.root.querySelector('#choice-prompt'),
      choiceOptions: this.root.querySelector('#choice-options'),
      pauseMenu: this.root.querySelector('#pause-menu'),
      settingsMenu: this.root.querySelector('#settings-menu'),
      creditsMenu: this.root.querySelector('#credits-menu'),
      gameoverScreen: this.root.querySelector('#gameover-screen'),
      gameoverStats: this.root.querySelector('#gameover-stats'),
      endingScreen: this.root.querySelector('#ending-screen'),
      endingTag: this.root.querySelector('#ending-tag'),
      endingTitle: this.root.querySelector('#ending-title'),
      endingSummary: this.root.querySelector('#ending-summary'),
      endingStats: this.root.querySelector('#ending-stats'),
      mobileControls: this.root.querySelector('#mobile-controls'),
      damageVignette: document.getElementById('damage-vignette')
    };

    this.els.minimapSlot.appendChild(this.minimap.canvas);
    this._bindEvents();
  }

  _bindEvents() {
    const q = (id) => this.root.querySelector(id);
    const click = () => this.game.audio.playUI('click');

    // Main Menu
    q('#btn-play').addEventListener('click', () => {
      this.game.audio.unlock();
      click();
      if (this.game.saveManager.hasSave()) this.game.continueGame();
      else this.game.startNewGame();
    });
    q('#btn-continue').addEventListener('click', () => {
      this.game.audio.unlock();
      click();
      this.game.continueGame();
    });
    q('#btn-new-game').addEventListener('click', () => {
      this.game.audio.unlock();
      click();
      this.game.startNewGame();
    });
    q('#btn-settings').addEventListener('click', () => {
      this.game.audio.unlock();
      click();
      this.openSettings('main');
    });
    q('#btn-credits').addEventListener('click', () => {
      this.game.audio.unlock();
      click();
      this.openCredits();
    });

    // Pause
    q('#btn-resume').addEventListener('click', () => { click(); this.game.resumeGame(); });
    q('#btn-save').addEventListener('click', () => {
      click();
      const ok = this.game.autoSave(true);
      this.notify(ok ? 'Game saved to browser storage.' : 'Save failed.');
    });
    q('#btn-pause-settings').addEventListener('click', () => { click(); this.openSettings('pause'); });
    q('#btn-pause-main').addEventListener('click', () => { click(); this.game.returnToMainMenu(); });

    // Settings
    q('#btn-close-settings').addEventListener('click', () => { click(); this.closeSettings(); });
    // Settings & Pause checkboxes/buttons clean
    q('#btn-save-settings').addEventListener('click', () => {
      click();
      const newSettings = {
        quality: q('#set-quality').value,
        masterVolume: parseFloat(q('#set-master').value),
        musicVolume: parseFloat(q('#set-music').value),
        sfxVolume: parseFloat(q('#set-sfx').value),
        mouseSensitivity: parseFloat(q('#set-sens').value),
        cameraDistance: parseFloat(q('#set-camdist').value),
        invertY: q('#set-invert').checked,
        autoSave: q('#set-autosave').checked,
        dayNightEnabled: q('#set-daynight').checked,
        showFps: q('#set-fps').checked
      };
      this.game.applySettings(newSettings);
      this.closeSettings();
      this.notify('Settings saved.');
    });

    // Clickable HUD quick actions & interact prompt
    q('#hud-btn-light').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.game.player.toggleFlashlight();
    });
    q('#hud-btn-bag').addEventListener('click', (e) => {
      e.currentTarget.blur();
      click();
      this.game.openInventory();
    });
    q('#hud-btn-pause').addEventListener('click', (e) => {
      e.currentTarget.blur();
      click();
      this.game.pauseGame();
    });
    q('#interact-prompt').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.game.triggerNearestInteract();
    });
    // Event delegation for clickable weapon hotbar buttons
    this.els.weaponHotbar.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-weapon]');
      if (!btn || btn.disabled) return;
      btn.blur();
      this.game.player.equipWeapon(btn.dataset.weapon);
    });

    // Skip cutscene button
    q('#btn-skip-cutscene').addEventListener('click', () => {
      click();
      this.game.skipCutscene();
    });

    // Credits
    q('#btn-close-credits').addEventListener('click', () => { click(); this.showMainMenu(); });

    // Inventory
    q('#btn-close-inv').addEventListener('click', () => { click(); this.game.closeInventory(); });
    q('#tab-bag').addEventListener('click', () => { click(); this.setInventoryTab('bag'); });
    q('#tab-craft').addEventListener('click', () => { click(); this.setInventoryTab('craft'); });

    // Note
    q('#btn-close-note').addEventListener('click', () => { click(); this.closeNote(); });

    // Game over / ending
    q('#btn-retry').addEventListener('click', () => { click(); this.game.continueGame(); });
    q('#btn-go-new').addEventListener('click', () => { click(); this.game.startNewGame(); });
    q('#btn-go-menu').addEventListener('click', () => { click(); this.game.returnToMainMenu(); });
    q('#btn-end-new').addEventListener('click', () => { click(); this.game.startNewGame(); });
    q('#btn-end-menu').addEventListener('click', () => { click(); this.game.returnToMainMenu(); });

    // Setup mobile controls if touch
    this._wireMobileControls();
  }

  _wireMobileControls() {
    if (this._mobileWired) return;
    this._mobileWired = true;
    const input = this.game.input;
    const joy = this.root.querySelector('#touch-joystick');
    const knob = this.root.querySelector('#touch-knob');
    const lookZone = this.root.querySelector('#touch-look-zone');

    let joyId = null;
    let joyCenter = { x: 0, y: 0 };
    joy.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      joyId = t.identifier;
      const rect = joy.getBoundingClientRect();
      joyCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    }, { passive: false });
    joy.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier !== joyId) continue;
        const dx = t.clientX - joyCenter.x;
        const dy = t.clientY - joyCenter.y;
        const max = 42;
        const dist = Math.hypot(dx, dy);
        const cx = dist > max ? (dx / dist) * max : dx;
        const cy = dist > max ? (dy / dist) * max : dy;
        knob.style.transform = `translate(${cx}px, ${cy}px)`;
        input.touchMoveX = cx / max;
        input.touchMoveY = -cy / max;
        input.touchSprint = dist > max * 0.85;
      }
    }, { passive: false });
    const resetJoy = () => {
      joyId = null;
      knob.style.transform = 'translate(0px, 0px)';
      input.touchMoveX = 0;
      input.touchMoveY = 0;
      input.touchSprint = false;
    };
    joy.addEventListener('touchend', resetJoy);
    joy.addEventListener('touchcancel', resetJoy);

    // Touch camera look
    let lookId = null;
    let lastX = 0;
    let lastY = 0;
    lookZone.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0];
      lookId = t.identifier;
      lastX = t.clientX;
      lastY = t.clientY;
    }, { passive: true });
    lookZone.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== lookId) continue;
        input.addTouchLook((t.clientX - lastX) * 1.4, (t.clientY - lastY) * 1.2);
        lastX = t.clientX;
        lastY = t.clientY;
      }
    }, { passive: true });
    lookZone.addEventListener('touchend', () => { lookId = null; });

    const fireBtn = this.root.querySelector('#touch-btn-fire');
    const startFire = (e) => {
      e.preventDefault();
      input.touchFire = true;
      input.triggerVirtualKey('Mouse0');
    };
    const endFire = () => { input.touchFire = false; };
    fireBtn.addEventListener('touchstart', startFire, { passive: false });
    fireBtn.addEventListener('touchend', endFire);
    fireBtn.addEventListener('touchcancel', endFire);
    fireBtn.addEventListener('mousedown', startFire);
    fireBtn.addEventListener('mouseup', endFire);
    fireBtn.addEventListener('mouseleave', endFire);

    this.root.querySelector('#touch-btn-interact').addEventListener('click', () => input.triggerVirtualKey('KeyE'));
    this.root.querySelector('#touch-btn-reload').addEventListener('click', () => input.triggerVirtualKey('KeyR'));
    this.root.querySelector('#touch-btn-jump').addEventListener('click', () => input.triggerVirtualKey('Space'));
    this.root.querySelector('#touch-btn-bag').addEventListener('click', () => input.triggerVirtualKey('Tab'));
    this.root.querySelector('#touch-btn-pause').addEventListener('click', () => input.triggerVirtualKey('Escape'));
  }

  setLoading(progress, text) {
    this.els.loadingBar.style.width = `${Math.round(progress * 100)}%`;
    this.els.loadingStatus.textContent = text;
  }

  hideLoading() {
    this.els.loading.classList.remove('visible');
    setTimeout(() => this.els.loading.classList.add('hidden'), 350);
  }

  _hideAllOverlays() {
    ['mainMenu', 'invModal', 'noteModal', 'choiceModal', 'pauseMenu', 'settingsMenu', 'creditsMenu', 'gameoverScreen', 'endingScreen']
      .forEach((k) => this.els[k].classList.add('hidden'));
  }

  showMainMenu() {
    this._hideAllOverlays();
    this.els.mainMenu.classList.add('visible');
    this.els.mainMenu.classList.remove('hidden');
    this.els.hud.classList.add('hidden');
    this.els.mobileControls.classList.add('hidden');
    this.els.cineBars.classList.add('hidden');
    this.activeOverlay = 'main';

    const summary = this.game.saveManager.getSaveSummary();
    if (summary) {
      this.els.btnContinue.classList.remove('hidden');
      this.els.saveBadge.classList.remove('hidden');
      this.els.saveBadge.textContent = `SAVED • Mission ${summary.missionIndex}: ${summary.missionTitle} — ${summary.zone} (${formatTime(summary.playTime)})`;
    } else {
      this.els.btnContinue.classList.add('hidden');
      this.els.saveBadge.classList.add('hidden');
    }
  }

  showHUD() {
    this._hideAllOverlays();
    this.els.hud.classList.remove('hidden');
    this.activeOverlay = 'none';
    if (this.game.input.isTouchDevice) {
      this.els.mobileControls.classList.remove('hidden');
    }
  }

  showPause() {
    this._hideAllOverlays();
    this.els.pauseMenu.classList.remove('hidden');
    this.activeOverlay = 'pause';
  }

  openSettings(returnTo = 'main') {
    this.previousOverlay = returnTo;
    const s = this.game.settings;
    const q = (id) => this.root.querySelector(id);
    q('#set-quality').value = s.quality;
    q('#set-master').value = s.masterVolume;
    q('#set-music').value = s.musicVolume;
    q('#set-sfx').value = s.sfxVolume;
    q('#set-sens').value = s.mouseSensitivity;
    q('#set-camdist').value = s.cameraDistance ?? 3.6;
    q('#set-invert').checked = Boolean(s.invertY);
    q('#set-autosave').checked = Boolean(s.autoSave);
    q('#set-daynight').checked = Boolean(s.dayNightEnabled);
    q('#set-fps').checked = Boolean(s.showFps);

    this._hideAllOverlays();
    this.els.settingsMenu.classList.remove('hidden');
    this.activeOverlay = 'settings';
  }

  closeSettings() {
    if (this.previousOverlay === 'pause') this.showPause();
    else this.showMainMenu();
  }

  openCredits() {
    this._hideAllOverlays();
    this.els.creditsMenu.classList.remove('hidden');
    this.activeOverlay = 'credits';
  }

  openInventory(tab = 'bag') {
    this._hideAllOverlays();
    this.els.invModal.classList.remove('hidden');
    this.activeOverlay = 'inventory';
    this.setInventoryTab(tab);
  }

  setInventoryTab(tab) {
    this.inventoryTab = tab;
    this.root.querySelector('#tab-bag').classList.toggle('active', tab === 'bag');
    this.root.querySelector('#tab-craft').classList.toggle('active', tab === 'craft');
    this.els.bagView.classList.toggle('hidden', tab !== 'bag');
    this.els.craftView.classList.toggle('hidden', tab !== 'craft');
    this.refreshInventory();
  }

  refreshInventory() {
    const p = this.game.player;
    const inv = this.game.inventory;

    // Weapon slots
    this.els.invWeapons.innerHTML = '';
    WEAPON_ORDER.forEach((wid) => {
      const def = WEAPONS[wid];
      const owned = p.unlockedWeapons.has(wid);
      const eq = p.equippedWeapon === wid;
      const btn = document.createElement('button');
      btn.className = `weapon-slot-btn ${eq ? 'active' : ''} ${owned ? '' : 'locked'}`;
      const ammoStr = def.type === 'firearm' ? `${p.magAmmo[wid] || 0}/${inv.count(def.ammoType)}` : 'MELEE';
      btn.innerHTML = `<span class="ws-num">${def.slot}</span><span class="ws-name">${owned ? def.shortName : 'LOCKED'}</span><span class="ws-ammo">${owned ? ammoStr : '—'}</span>`;
      if (owned) {
        btn.addEventListener('click', () => {
          p.equipWeapon(wid);
          this.refreshInventory();
        });
      }
      this.els.invWeapons.appendChild(btn);
    });

    // 20-slot grid
    this.els.invGrid.innerHTML = '';
    inv.slots.forEach((slot, idx) => {
      const cell = document.createElement('button');
      cell.className = `inv-slot ${this.selectedSlot === idx ? 'selected' : ''} ${slot ? 'filled' : ''}`;
      if (slot) {
        const def = ITEMS[slot.id];
        cell.innerHTML = `<span class="item-icon" style="color:${def.color}">${def.icon}</span><span class="item-qty">${slot.qty}</span><span class="item-short">${def.name.split(' ')[0]}</span>`;
      }
      cell.addEventListener('click', () => {
        this.selectedSlot = idx;
        this.game.audio.playUI('click');
        this.refreshInventory();
      });
      this.els.invGrid.appendChild(cell);
    });

    // Detail pane
    const sel = this.selectedSlot >= 0 ? inv.slots[this.selectedSlot] : null;
    if (sel) {
      const def = ITEMS[sel.id];
      const usable = Boolean(def.use);
      this.els.invDetail.innerHTML = `
        <div class="detail-head">
          <div class="detail-icon" style="color:${def.color}">${def.icon}</div>
          <div>
            <div class="detail-name">${def.name}</div>
            <div class="detail-cat">${def.category.toUpperCase()} • QTY ${sel.qty}</div>
          </div>
        </div>
        <p class="detail-desc">${def.description}</p>
        <div class="detail-actions">
          ${usable ? '<button id="btn-use-item" class="btn-primary">USE ITEM</button>' : '<span class="muted-note">Used automatically or in crafting/objectives.</span>'}
        </div>
      `;
      const useBtn = this.els.invDetail.querySelector('#btn-use-item');
      if (useBtn) {
        useBtn.addEventListener('click', () => {
          const res = inv.useSlot(this.selectedSlot, p);
          this.notify(res.msg);
          this.game.audio.playUI(res.ok ? 'success' : 'error');
          if (!inv.slots[this.selectedSlot]) this.selectedSlot = -1;
          this.refreshInventory();
        });
      }
    } else {
      this.els.invDetail.innerHTML = '<div class="empty-detail">Select an item to inspect or consume.</div>';
    }

    // Stats summary
    this.els.invStats.innerHTML = `
      <div><span>Health</span><strong>${Math.round(p.health)}%</strong></div>
      <div><span>Hunger</span><strong>${Math.round(p.hunger)}%</strong></div>
      <div><span>Hydration</span><strong>${Math.round(p.hydration)}%</strong></div>
      <div><span>Infected Slain</span><strong>${p.kills}</strong></div>
    `;

    // Crafting list
    this.els.craftList.innerHTML = '';
    const recipes = this.game.crafting.getRecipes();
    recipes.forEach((r) => {
      const row = document.createElement('div');
      row.className = `craft-row ${r.canCraft ? '' : 'cant'}`;
      const ings = r.ingredients.map((i) => {
        const have = inv.count(i.id);
        const nm = ITEMS[i.id]?.name || i.id;
        return `<span class="ing ${have >= i.qty ? 'ok' : 'low'}">${nm} ${have}/${i.qty}</span>`;
      }).join('');
      const alreadyReinforced = r.special === 'reinforce_bat' && p.batReinforced;
      row.innerHTML = `
        <div class="craft-info">
          <div class="craft-name">${r.name}</div>
          <div class="craft-desc">${r.desc}</div>
          <div class="craft-ings">${ings}</div>
        </div>
        <button class="btn-secondary craft-btn" ${(!r.canCraft || alreadyReinforced) ? 'disabled' : ''}>${alreadyReinforced ? 'DONE' : 'CRAFT'}</button>
      `;
      row.querySelector('.craft-btn').addEventListener('click', () => {
        const res = this.game.crafting.craft(r.id);
        this.notify(res.msg);
        this.game.audio.playUI(res.ok ? 'success' : 'error');
        this.refreshInventory();
      });
      this.els.craftList.appendChild(row);
    });
  }

  openNote(note) {
    this._hideAllOverlays();
    this.els.noteMeta.textContent = `${note.author} • ${note.date}`;
    this.els.noteTitle.textContent = note.title;
    this.els.noteBody.textContent = note.body;
    this.els.noteModal.classList.remove('hidden');
    this.activeOverlay = 'note';
    this.game.input.setGameplayActive(false);
  }

  closeNote() {
    this.els.noteModal.classList.add('hidden');
    this.activeOverlay = 'none';
    this.showHUD();
    this.game.resumeGameplayInput();
  }

  showChoice(choiceData, cb) {
    this.choiceCb = cb;
    this._hideAllOverlays();
    this.els.choiceTitle.textContent = choiceData.title;
    this.els.choicePrompt.textContent = choiceData.prompt;
    this.els.choiceOptions.innerHTML = '';
    choiceData.options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn';
      btn.innerHTML = `<div class="cb-title">${opt.label}</div><div class="cb-desc">${opt.detail}</div>`;
      btn.addEventListener('click', () => {
        this.game.audio.playUI('click');
        this.els.choiceModal.classList.add('hidden');
        this.activeOverlay = 'none';
        this.showHUD();
        this.game.resumeGameplayInput();
        if (this.choiceCb) this.choiceCb(opt.id);
      });
      this.els.choiceOptions.appendChild(btn);
    });
    this.els.choiceModal.classList.remove('hidden');
    this.activeOverlay = 'choice';
    this.game.state = 'choice';
    this.game.input.setGameplayActive(false);
  }

  showGameOver() {
    this._hideAllOverlays();
    const p = this.game.player;
    this.els.gameoverStats.textContent = `Infected eliminated: ${p.kills} • Time survived: ${formatTime(this.game.playTime)} • Mission ${this.game.missions.currentIndex + 1}`;
    this.els.gameoverScreen.classList.remove('hidden');
    this.activeOverlay = 'gameover';
  }

  showEnding(ending) {
    this._hideAllOverlays();
    const p = this.game.player;
    this.els.endingTag.textContent = ending.tag;
    this.els.endingTitle.textContent = ending.title;
    this.els.endingSummary.textContent = ending.summary;
    this.els.endingStats.innerHTML = `
      <div><span>Infected Slain</span><strong>${p.kills}</strong></div>
      <div><span>Time Survived</span><strong>${formatTime(this.game.playTime)}</strong></div>
      <div><span>Shelter Choice</span><strong>${this.game.missions.choices.shelter_meds === 'share' ? 'Shared' : 'Kept'}</strong></div>
      <div><span>Vesper Data</span><strong>${this.game.missions.choices.vesper_data === 'preserve' ? 'Preserved' : 'Destroyed'}</strong></div>
    `;
    this.els.endingScreen.classList.remove('hidden');
    this.activeOverlay = 'ending';
  }

  setCutsceneMode(active) {
    this.els.cineBars.classList.toggle('hidden', !active);
    this.els.hud.classList.toggle('hidden', active || this.activeOverlay !== 'none');
  }

  showBanner(kicker, title, duration = 3.8) {
    this.els.bannerKicker.textContent = kicker;
    this.els.bannerTitle.textContent = title;
    this.els.bannerBox.classList.remove('hidden');
    this.els.bannerBox.classList.add('show');
    this.bannerTimer = duration;
  }

  showDialogueSequence(lines, onDone = null) {
    this.dialogueQueue = [...lines];
    this.dialogueDoneCb = onDone;
    this._nextDialogue();
  }

  _nextDialogue() {
    if (this.dialogueQueue.length === 0) {
      this.activeDialogue = null;
      this.els.dialogueBox.classList.add('hidden');
      const cb = this.dialogueDoneCb;
      this.dialogueDoneCb = null;
      if (cb) cb();
      return;
    }
    this.activeDialogue = this.dialogueQueue.shift();
    this.dialogueTimer = this.activeDialogue.duration || 4.0;
    this.els.dialogueSpeaker.textContent = this.activeDialogue.speaker;
    this.els.dialogueText.textContent = this.activeDialogue.text;
    this.els.dialogueBox.classList.remove('hidden');
  }

  notify(text) {
    this.els.toast.textContent = text;
    this.els.toast.classList.remove('hidden');
    clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      this.els.toast.classList.add('hidden');
    }, 3000);
  }

  triggerHitMarker(isHeadshot = false) {
    this.hitMarkerTimer = 0.14;
    this.els.hitMarker.classList.remove('hidden');
    this.els.hitMarker.classList.toggle('head', isHeadshot);
  }

  updateHUD(dt, game) {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.els.bannerBox.classList.remove('show');
        this.els.bannerBox.classList.add('hidden');
      }
    }
    if (this.activeDialogue && game.state === 'playing') {
      this.dialogueTimer -= dt;
      if (this.dialogueTimer <= 0) this._nextDialogue();
    }
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) this.els.hitMarker.classList.add('hidden');
    }

    if (this.activeOverlay !== 'none') return;

    const p = game.player;
    const m = game.missions.getCurrentMission();
    const target = game.missions.getObjectiveTarget();

    // Damage vignette
    const lowHp = p.health < 35 ? (35 - p.health) / 35 * 0.45 : 0;
    this.els.damageVignette.style.opacity = Math.min(0.85, p.hitFlash * 0.65 + lowHp).toFixed(2);

    // Bars
    this.els.barHealth.style.width = `${p.health}%`;
    this.els.valHealth.textContent = Math.round(p.health);
    this.els.barStamina.style.width = `${p.stamina}%`;
    this.els.valStamina.textContent = Math.round(p.stamina);
    this.els.barHunger.style.width = `${p.hunger}%`;
    this.els.barHydration.style.width = `${p.hydration}%`;

    // Zone & mission
    this.els.zoneLabel.textContent = game.getCurrentZoneName().toUpperCase();
    this.els.missionTitle.textContent = `MISSION ${m.number} — ${m.title}`;
    this.els.missionObj.textContent = game.missions.getObjectiveText();
    if (target) {
      const dist = Math.round(dist2D(p.pos.x, p.pos.z, target.x, target.z));
      this.els.missionDist.textContent = `${dist}m away`;
    } else {
      this.els.missionDist.textContent = '';
    }

    // Compass heading + directional cue to mission target
    const deg = (((-p.camYaw * 180) / Math.PI) % 360 + 360) % 360;
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const dir = dirs[Math.round(deg / 45) % 8];
    let cue = '';
    if (target) {
      const toTargetAngle = Math.atan2(-(target.x - p.pos.x), -(target.z - p.pos.z));
      let rel = ((toTargetAngle - p.camYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (rel < -Math.PI) rel += Math.PI * 2;
      cue = Math.abs(rel) < 0.35 ? '  ▲ OBJ' : rel < 0 ? '  ◄ OBJ' : '  OBJ ►';
    }
    this.els.compassText.textContent = `${dir}  •  ${Math.round(deg)}°${cue}`;

    // Clock & FPS
    const hrs = Math.floor(game.worldHour);
    const mins = Math.floor((game.worldHour - hrs) * 60);
    this.els.clockLabel.textContent = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
    this.els.fpsLabel.classList.toggle('hidden', !game.settings.showFps);
    if (game.settings.showFps) {
      this.els.fpsLabel.textContent = `${Math.round(game.currentFps)} FPS`;
    }

    // Boss HP bar
    const boss = game.zombies.find((z) => z.isBoss && z.alive && dist2D(p.pos.x, p.pos.z, z.pos.x, z.pos.z) < 38);
    if (boss) {
      this.els.bossWrap.classList.remove('hidden');
      this.els.bossName.textContent = boss.name.toUpperCase();
      this.els.bossFill.style.width = `${(boss.hp / boss.maxHp) * 100}%`;
    } else {
      this.els.bossWrap.classList.add('hidden');
    }

    // Weapon & ammo
    const def = p.getEquippedWeaponDef();
    this.els.weaponName.textContent = `${def.name}${def.id === 'bat' && p.batReinforced ? ' +' : ''}`.toUpperCase();
    this.els.barDurability.style.width = `${p.weaponDurability[def.id] ?? 100}%`;
    if (def.type === 'firearm') {
      this.els.ammoMag.textContent = p.magAmmo[def.id] || 0;
      this.els.ammoRes.textContent = `/ ${game.inventory.count(def.ammoType)}`;
    } else {
      this.els.ammoMag.textContent = '∞';
      this.els.ammoRes.textContent = 'MELEE';
    }

    // Hotbar buttons (real clickable weapon switches, skip DOM write when unchanged)
    const hotbarHtml = WEAPON_ORDER.map((wid) => {
      const wd = WEAPONS[wid];
      const own = p.unlockedWeapons.has(wid);
      const act = p.equippedWeapon === wid;
      return `<button type="button" data-weapon="${wid}" ${own ? '' : 'disabled'} class="hb-pill ${act ? 'active' : ''} ${own ? '' : 'locked'}">${wd.slot} ${wd.shortName}</button>`;
    }).join('');
    if (this._lastHotbarHtml !== hotbarHtml) {
      this._lastHotbarHtml = hotbarHtml;
      this.els.weaponHotbar.innerHTML = hotbarHtml;
    }

    // Reload bar
    if (p.reloadTimer > 0 && p.reloadDuration > 0) {
      this.els.reloadWrap.classList.remove('hidden');
      const pct = (1 - p.reloadTimer / p.reloadDuration) * 100;
      this.els.reloadFill.style.width = `${pct}%`;
    } else {
      this.els.reloadWrap.classList.add('hidden');
    }

    // Interaction prompt
    const near = game.nearestInteractable;
    const promptTxt = near ? near.getPromptText() : '';
    if (promptTxt) {
      this.els.interactPrompt.textContent = promptTxt;
      this.els.interactPrompt.classList.remove('hidden');
    } else {
      this.els.interactPrompt.classList.add('hidden');
    }

    // Pointer lock subtle reminder on desktop
    const showLock = !game.input.isTouchDevice && !game.input.pointerLocked && !game.activeCutscene;
    this.els.lockHint.classList.toggle('hidden', !showLock);

    // Minimap render
    this.minimap.render(p, game.zombies, game.interactables, game.npcs, target, game.elapsedTime);
  }
}
