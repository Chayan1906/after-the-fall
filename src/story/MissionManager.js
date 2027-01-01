import { DIALOGUES, ENDINGS, MISSIONS, STORY_CHOICES } from './StoryData.js';
import { dist2D } from '../utils/math.js';
import { Zombie } from '../entities/Zombie.js';

export class MissionManager {
  constructor(game) {
    this.game = game;
    this.currentIndex = 0;
    this.stepIndex = 0;
    this.completedMissions = new Set();
    this.flags = new Set();
    this.choices = {};
    this.cityLootCount = 0;

    // Shelter defense wave state
    this.defenseActive = false;
    this.defenseWave = 0;
    this.defenseZombies = [];
    this.defenseCooldown = 0;

    // Boss references
    this.apexDefeated = false;
    this.wardenDefeated = false;
    this.gameEnded = false;
    this.activeCutscene = null;
  }

  reset() {
    this.currentIndex = 0;
    this.stepIndex = 0;
    this.completedMissions.clear();
    this.flags.clear();
    this.choices = {};
    this.cityLootCount = 0;
    this.defenseActive = false;
    this.defenseWave = 0;
    this.defenseZombies = [];
    this.defenseCooldown = 0;
    this.apexDefeated = false;
    this.wardenDefeated = false;
    this.gameEnded = false;
    this.activeCutscene = null;
  }

  getCurrentMission() {
    return MISSIONS[Math.min(this.currentIndex, MISSIONS.length - 1)];
  }

  getCurrentStep() {
    const m = this.getCurrentMission();
    return m.steps[Math.min(this.stepIndex, m.steps.length - 1)];
  }

  getObjectiveText() {
    const s = this.getCurrentStep();
    if (s.id === 'loot_city') {
      return `Loot supply containers in the city (${Math.min(2, this.cityLootCount)}/2)`;
    }
    if (s.id === 'defend_shelter' && this.defenseActive) {
      const alive = this.defenseZombies.filter((z) => z.alive).length;
      return `Defend Mercy Haven — Wave ${this.defenseWave}/2 (${alive} left)`;
    }
    return s.text;
  }

  getObjectiveTarget() {
    const s = this.getCurrentStep();
    return s.target || null;
  }

  startOpeningSequence() {
    if (this.flags.has('opening_done')) return;
    this.flags.add('opening_done');
    this.game.queueCutscene({
      duration: 6.2,
      camStart: { x: -55, y: 3.4, z: 62 },
      camEnd: { x: -61, y: 2.3, z: 69.5 },
      lookAt: { x: -62, y: 1.25, z: 66 },
      title: 'MISSION 1',
      subtitle: 'THE AWAKENING — ST. JUDE HOSPITAL'
    }, () => {
      this.game.ui.showDialogueSequence(DIALOGUES.opening);
    });
  }

  _advanceMission(nextIdx) {
    if (nextIdx <= this.currentIndex) return;
    const prev = MISSIONS[this.currentIndex];
    if (prev) this.completedMissions.add(prev.id);
    this.currentIndex = nextIdx;
    this.stepIndex = 0;
    const next = MISSIONS[nextIdx];
    if (next) {
      this.game.audio.playMissionComplete();
      this.game.ui.showBanner(`MISSION ${next.number}`, next.title, 4.2);
      this.game.autoSave();
    }
  }

  onLootOpened(interactable) {
    if (this.currentIndex === 0 && interactable.id.startsWith('hosp_') && this.stepIndex === 0) {
      this.stepIndex = 1;
      this.game.ui.notify('Hospital supplies secured. Recover the Pistol or head east.');
    }
    if (interactable.id.startsWith('city_')) {
      this.cityLootCount++;
      if (this.currentIndex === 1 && this.cityLootCount >= 2) {
        this._advanceMission(2);
      }
    }
  }

  onNoteRead(noteId) {
    if (noteId === 'hospital_note' && this.currentIndex === 0 && this.stepIndex === 0) {
      this.stepIndex = 1;
    }
  }

  onWeaponPicked(weaponId) {
    if (weaponId === 'pistol' && this.currentIndex === 0 && this.stepIndex <= 1) {
      this.stepIndex = 2;
    }
  }

  onDoorOpened(doorId) {
    if (doorId === 'hospital_exit_door' && this.currentIndex === 0) {
      this._advanceMission(1);
      this.game.queueCutscene({
        duration: 5.0,
        camStart: { x: -45, y: 2.2, z: 58 },
        camEnd: { x: -24, y: 7.5, z: 46 },
        lookAt: { x: 0, y: 1.5, z: 22 },
        title: 'DEAD CITY STREETS',
        subtitle: '2031 — AFTER THE COLLAPSE'
      }, () => {
        this.game.ui.showDialogueSequence(DIALOGUES.city_enter);
      });
    }
  }

  onRadioActivated() {
    if (this.flags.has('radio_done')) {
      this.game.ui.showDialogueSequence([DIALOGUES.radio_transmission[1]]);
      return;
    }
    this.flags.add('radio_done');
    this.game.audio.playRadioStatic(2.2);
    if (this.currentIndex < 3) {
      this._advanceMission(3);
    }
    this.game.queueCutscene({
      duration: 6.5,
      camStart: { x: -52, y: 2.8, z: -2 },
      camEnd: { x: -69, y: 14, z: -1 },
      lookAt: { x: -65, y: 14, z: -11 },
      title: '146.8 MHz',
      subtitle: 'TRANSMISSION INTERCEPTED'
    }, () => {
      this.game.ui.showDialogueSequence(DIALOGUES.radio_transmission);
    });
  }

  onNPCTalk(npcId) {
    if (npcId === 'elena') {
      if (!this.flags.has('shelter_started')) {
        this.flags.add('shelter_started');
        if (this.currentIndex < 3) this.currentIndex = 3;
        this.stepIndex = 1;
        this.game.ui.showDialogueSequence(DIALOGUES.elena_meet, () => {
          this._startShelterDefense();
        });
      } else if (this.defenseActive) {
        this.game.ui.notify('Elena: Hold the west gate! Clear the remaining infected!');
      } else if (!this.flags.has('shelter_choice_done')) {
        this.game.ui.showDialogueSequence(DIALOGUES.elena_after, () => {
          this.game.ui.showChoice(STORY_CHOICES.shelter_meds, (choiceId) => {
            this.choices.shelter_meds = choiceId;
            this.flags.add('shelter_choice_done');
            if (choiceId === 'share') {
              if (this.game.inventory.has('bandage', 1)) this.game.inventory.remove('bandage', 1);
              else if (this.game.inventory.has('medkit', 1)) this.game.inventory.remove('medkit', 1);
              this.game.inventory.add('ammo_556', 18);
              this.game.inventory.add('ammo_shell', 6);
              this.game.ui.notify('Elena gave you 18× 5.56mm & 6× Shells in gratitude!');
            } else {
              this.game.ui.notify('You kept your medical supplies. Mercy Haven grows quiet.');
            }
            this.game.audio.playUI('success');
            this._advanceMission(4);
            this.game.autoSave();
          });
        });
      } else {
        this.game.ui.showDialogueSequence([
          { speaker: 'ELENA', text: 'Watch yourself inside that tunnel, Aryan. Bring Mira back alive.', duration: 4.0 }
        ]);
      }
    } else if (npcId === 'rao') {
      this.game.ui.showDialogueSequence(DIALOGUES.rao_talk);
    }
  }

  _startShelterDefense() {
    this.defenseActive = true;
    this.defenseWave = 1;
    this._spawnDefenseWave(1);
    this.game.ui.showBanner('SHELTER SIEGE', 'Defend Mercy Haven West Gate — Wave 1/2', 4.0);
  }

  _spawnDefenseWave(waveNum) {
    this.defenseZombies = [];
    const list = waveNum === 1
      ? [['normal', 26, 16], ['normal', 24, 24], ['runner', 22, 19], ['normal', 28, 22]]
      : [['runner', 22, 15], ['screamer', 25, 25], ['tank', 23, 20], ['runner', 28, 18], ['normal', 26, 23]];

    for (const [type, x, z] of list) {
      const zObj = new Zombie(this.game.scene, type, x, z, { initialState: 'chase' });
      zObj.targetPos = { x: 42, z: 20 };
      zObj.alertToTarget(44, 20);
      this.game.zombies.push(zObj);
      this.defenseZombies.push(zObj);
    }
  }

  onLabTerminal() {
    if (this.flags.has('lab_done')) {
      this.game.ui.showDialogueSequence([DIALOGUES.lab_truth[0]]);
      return;
    }
    this.flags.add('lab_done');
    this.game.inventory.add('serum_data', 1);
    this.game.inventory.add('keycard_s9', 1);
    this.game.queueCutscene({
      duration: 5.5,
      camStart: { x: -61, y: 2.2, z: -72 },
      camEnd: { x: -46, y: 4.5, z: -86 },
      lookAt: { x: -58, y: 2.0, z: -78 },
      title: 'PROJECT VESPER',
      subtitle: 'HELIOS BIO-LAB ARCHIVE'
    }, () => {
      this.game.ui.showDialogueSequence(DIALOGUES.lab_truth, () => {
        this.game.ui.showChoice(STORY_CHOICES.vesper_data, (choiceId) => {
          this.choices.vesper_data = choiceId;
          if (choiceId === 'destroy') {
            this.game.inventory.remove('serum_data', 1);
            this.game.ui.notify('Project Vesper archive purged. Override chip retained for Sector 9.');
          } else {
            this.game.ui.notify('Vesper Research Drive secured. Bring it to Sector 9!');
          }
          this.game.audio.playUI('success');
          this._advanceMission(5);
          this.game.autoSave();
        });
      });
    });
  }

  onZombieKilled(z) {
    if (z.tag === 'warden') {
      this.wardenDefeated = true;
      this.game.inventory.add('ammo_556', 24);
      this.game.inventory.add('medkit', 1);
      this.game.ui.showBanner('THE WARDEN DEFEATED', 'Quarantine Gate Clear — Proceed East to Sector 9', 4.5);
    } else if (z.tag === 'apex') {
      this.apexDefeated = true;
      if (this.currentIndex === 5 && this.stepIndex < 3) {
        this.stepIndex = 3;
      }
      this.game.ui.showBanner('SPECIMEN APEX ELIMINATED', 'Quarantine Vault Unlocked — Reach Mira!', 5.0);
    }
  }

  onMiraReached() {
    if (!this.apexDefeated) {
      this.game.ui.notify('Defeat Specimen Apex guarding the helipad first!');
      return;
    }
    if (this.gameEnded) return;
    this.gameEnded = true;
    this.completedMissions.add('m6_find_mira');
    this.game.autoSave();

    this.game.queueCutscene({
      duration: 6.2,
      camStart: { x: 72, y: 2.3, z: -76 },
      camEnd: { x: 76, y: 2.1, z: -83.5 },
      lookAt: { x: 78.5, y: 1.35, z: -80 },
      title: 'MIRA',
      subtitle: 'SECTOR 9 QUARANTINE VAULT'
    }, () => {
      this.game.ui.showDialogueSequence(DIALOGUES.mira_reunion, () => {
        const ending = this.computeEnding();
        this.game.finishCampaign(ending);
      });
    });
  }

  computeEnding() {
    const shared = this.choices.shelter_meds === 'share';
    const preserved = this.choices.vesper_data === 'preserve';
    if (shared && preserved) return ENDINGS.hope_reborn;
    if (shared && !preserved) return ENDINGS.quiet_freedom;
    return ENDINGS.lone_survivors;
  }

  update(dt, player) {
    // Check spatial story triggers
    if (this.currentIndex === 1 && this.stepIndex === 0 && dist2D(player.pos.x, player.pos.z, 0, 38) < 22) {
      this.stepIndex = 1;
    }
    if (this.currentIndex === 2 && this.stepIndex === 0 && dist2D(player.pos.x, player.pos.z, -56, -6.4) < 16) {
      this.stepIndex = 1;
    }
    if (this.currentIndex === 4 && this.stepIndex === 0 && player.pos.z < -30 && player.pos.x < -25) {
      this.stepIndex = 1;
      this.game.ui.notify('Subway Tunnel — stay alert for Runners in the dark.');
    }
    if (!this.flags.has('cp_msg') && dist2D(player.pos.x, player.pos.z, 0, -34) < 16) {
      this.flags.add('cp_msg');
      this.game.ui.showDialogueSequence(DIALOGUES.checkpoint_approach);
    }
    if (this.currentIndex === 5) {
      if (this.stepIndex === 0 && player.pos.z < -42) this.stepIndex = 1;
      if (this.stepIndex <= 1 && player.pos.x > 36 && player.pos.z < -48) {
        this.stepIndex = 2;
        if (!this.flags.has('apex_msg')) {
          this.flags.add('apex_msg');
          this.game.ui.showDialogueSequence(DIALOGUES.apex_warning);
        }
      }
      if (this.apexDefeated && this.stepIndex < 3) this.stepIndex = 3;
    }

    // Shelter defense wave tick
    if (this.defenseActive) {
      const alive = this.defenseZombies.filter((z) => z.alive).length;
      if (alive === 0) {
        if (this.defenseWave === 1) {
          this.defenseCooldown += dt;
          if (this.defenseCooldown >= 2.5) {
            this.defenseCooldown = 0;
            this.defenseWave = 2;
            this._spawnDefenseWave(2);
            this.game.ui.showBanner('WAVE 2/2', 'Warning — Screamer & Brute Tank approaching!', 4.0);
          }
        } else {
          this.defenseActive = false;
          this.stepIndex = 2;
          this.game.audio.playMissionComplete();
          this.game.ui.showBanner('SHELTER SECURED', 'Speak to Elena inside Mercy Haven', 4.5);
        }
      }
    }
  }

  serialize() {
    return {
      currentIndex: this.currentIndex,
      stepIndex: this.stepIndex,
      completedMissions: Array.from(this.completedMissions),
      flags: Array.from(this.flags),
      choices: { ...this.choices },
      cityLootCount: this.cityLootCount,
      wardenDefeated: this.wardenDefeated,
      apexDefeated: this.apexDefeated
    };
  }

  deserialize(data) {
    if (!data) return;
    this.currentIndex = data.currentIndex ?? 0;
    this.stepIndex = data.stepIndex ?? 0;
    this.completedMissions = new Set(data.completedMissions || []);
    this.flags = new Set(data.flags || []);
    this.choices = { ...(data.choices || {}) };
    this.cityLootCount = data.cityLootCount ?? 0;
    this.wardenDefeated = Boolean(data.wardenDefeated);
    this.apexDefeated = Boolean(data.apexDefeated);
    this.defenseActive = false;
  }
}
