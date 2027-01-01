import { DEFAULT_SETTINGS, GAME_VERSION, SAVE_KEY, SETTINGS_KEY } from '../config/constants.js';

export class SaveManager {
  loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_SETTINGS, ...parsed };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  saveSettings(settings) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      return true;
    } catch {
      return false;
    }
  }

  hasSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      return Boolean(data && data.player && data.mission);
    } catch {
      return false;
    }
  }

  getSaveSummary() {
    const data = this.loadGame();
    if (!data) return null;
    return {
      missionTitle: data.missionTitle || 'The Awakening',
      missionIndex: (data.mission?.currentIndex ?? 0) + 1,
      zone: data.zoneName || 'St. Jude Hospital',
      savedAt: data.savedAt || Date.now(),
      health: Math.round(data.player?.health ?? 100),
      playTime: data.playTime ?? 0
    };
  }

  saveGame(snapshot) {
    try {
      const payload = {
        version: GAME_VERSION,
        savedAt: Date.now(),
        ...snapshot
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || !data.player || !data.mission) return null;
      return data;
    } catch {
      return null;
    }
  }

  clearSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}
