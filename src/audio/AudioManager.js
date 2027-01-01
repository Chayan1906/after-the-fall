export class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.ambienceGain = null;
    this.unlocked = false;
    this.muted = false;
    this.masterVolume = 0.75;
    this.musicVolume = 0.5;
    this.sfxVolume = 0.85;
    this.noiseBuffer = null;
    this.rainNode = null;
    this.windNode = null;
    this.droneOscs = [];
    this.droneFilter = null;
    this.tension = 0;
    this.radioInterval = null;
  }

  init() {
    if (this.ctx) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambienceGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.ambienceGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this._createNoiseBuffer(2.5);
      this.applyVolumes();
      this._startAmbience();
      this._startMusicDrone();
      this.unlocked = this.ctx.state === 'running';
    } catch {
      this.ctx = null;
    }
  }

  unlock() {
    if (!this.ctx) {
      this.init();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().then(() => {
        this.unlocked = true;
      }).catch(() => {});
    } else if (this.ctx) {
      this.unlocked = true;
    }
  }

  setSettings({ masterVolume, musicVolume, sfxVolume }) {
    if (typeof masterVolume === 'number') this.masterVolume = masterVolume;
    if (typeof musicVolume === 'number') this.musicVolume = musicVolume;
    if (typeof sfxVolume === 'number') this.sfxVolume = sfxVolume;
    this.applyVolumes();
  }

  applyVolumes() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, now, 0.05);
    this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.35, now, 0.08);
    this.ambienceGain.gain.setTargetAtTime(this.musicVolume * 0.4 + 0.12, now, 0.1);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.05);
  }

  _createNoiseBuffer(durationSec) {
    const length = Math.floor(this.ctx.sampleRate * durationSec);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  _startAmbience() {
    if (!this.ctx || !this.noiseBuffer) return;

    // Rain loop
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = this.noiseBuffer;
    rainSrc.loop = true;
    const rainBP = this.ctx.createBiquadFilter();
    rainBP.type = 'bandpass';
    rainBP.frequency.value = 1850;
    rainBP.Q.value = 0.65;
    const rainGain = this.ctx.createGain();
    rainGain.gain.value = 0.11;
    rainSrc.connect(rainBP).connect(rainGain).connect(this.ambienceGain);
    rainSrc.start();
    this.rainNode = rainGain;

    // Wind loop
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;
    const windLP = this.ctx.createBiquadFilter();
    windLP.type = 'lowpass';
    windLP.frequency.value = 260;
    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.14;
    windSrc.connect(windLP).connect(windGain).connect(this.ambienceGain);
    windSrc.start();
    this.windNode = { filter: windLP, gain: windGain };
  }

  _startMusicDrone() {
    if (!this.ctx) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    filter.Q.value = 2.0;
    filter.connect(this.musicGain);
    this.droneFilter = filter;

    const freqs = [55.0, 82.41, 116.54]; // Low A minor / tritone horror mood
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 2 ? 'triangle' : 'sawtooth';
      osc.frequency.value = f;
      gain.gain.value = idx === 0 ? 0.24 : idx === 1 ? 0.12 : 0.05;
      osc.connect(gain).connect(filter);
      osc.start();
      this.droneOscs.push({ osc, gain, base: gain.gain.value });
    });
  }

  updateAmbience(rainIntensity, tensionLevel, elapsedTime) {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;
    this.tension += (tensionLevel - this.tension) * 0.04;

    try {
      if (this.rainNode) {
        this.rainNode.gain.setTargetAtTime(0.02 + rainIntensity * 0.18, now, 0.2);
      }
      if (this.windNode) {
        const gust = Math.sin(elapsedTime * 0.35) * 90 + Math.sin(elapsedTime * 0.13) * 60;
        this.windNode.filter.frequency.setTargetAtTime(Math.max(40, 220 + gust), now, 0.25);
        this.windNode.gain.gain.setTargetAtTime(0.08 + rainIntensity * 0.09, now, 0.25);
      }
      if (this.droneFilter) {
        const pulse = Math.sin(elapsedTime * (0.4 + this.tension * 1.4)) * 45;
        this.droneFilter.frequency.setTargetAtTime(Math.max(40, 160 + this.tension * 340 + pulse), now, 0.2);
      }
      if (this.droneOscs.length >= 3) {
        this.droneOscs[2].gain.gain.setTargetAtTime(0.03 + this.tension * 0.12, now, 0.25);
      }
    } catch (err) {
      if (!this._loggedAudioErr) {
        this._loggedAudioErr = true;
        console.error('Audio ambience error:', err);
      }
    }
  }

  _playNoiseBurst(duration, filterType, freq, q = 1, volume = 0.35, startFreq = null) {
    if (!this.ctx || !this.unlocked || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    if (startFreq) {
      filter.frequency.setValueAtTime(startFreq, now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freq), now + duration);
    } else {
      filter.frequency.setValueAtTime(freq, now);
    }
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter).connect(gain).connect(this.sfxGain);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  _playTone(type, startFreq, endFreq, duration, volume = 0.2, delay = 0) {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.015, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  playUI(kind = 'click') {
    if (!this.ctx || !this.unlocked) return;
    if (kind === 'hover') {
      this._playTone('sine', 520, 460, 0.045, 0.05);
    } else if (kind === 'click') {
      this._playTone('triangle', 360, 210, 0.075, 0.12);
    } else if (kind === 'error') {
      this._playTone('sawtooth', 165, 110, 0.16, 0.1);
    } else if (kind === 'success') {
      this._playTone('triangle', 420, 560, 0.14, 0.12, 0);
      this._playTone('triangle', 560, 740, 0.2, 0.12, 0.09);
    } else if (kind === 'pickup') {
      this._playTone('sine', 520, 780, 0.12, 0.11);
    }
  }

  playFootstep(surface = 'concrete', sprinting = false) {
    if (!this.ctx || !this.unlocked) return;
    const vol = sprinting ? 0.16 : 0.08;
    const pitch = surface === 'tile' ? 680 : surface === 'metal' ? 1200 : surface === 'grass' ? 950 : 380;
    this._playNoiseBurst(0.07, 'bandpass', pitch + Math.random() * 140, 1.8, vol);
    this._playTone('sine', 95 + Math.random() * 25, 42, 0.06, vol * 0.7);
  }

  playWeapon(weaponId) {
    if (!this.ctx || !this.unlocked) return;
    if (weaponId === 'bat') {
      this._playNoiseBurst(0.14, 'bandpass', 520, 1.1, 0.22, 920);
      this._playTone('triangle', 150, 70, 0.11, 0.14);
    } else if (weaponId === 'knife') {
      this._playNoiseBurst(0.1, 'highpass', 2200, 1.2, 0.18, 4200);
    } else if (weaponId === 'pistol') {
      this._playNoiseBurst(0.18, 'bandpass', 650, 0.65, 0.55, 2900);
      this._playTone('triangle', 220, 48, 0.14, 0.42);
    } else if (weaponId === 'shotgun') {
      this._playNoiseBurst(0.36, 'lowpass', 380, 0.5, 0.75, 2800);
      this._playTone('sawtooth', 145, 30, 0.28, 0.52);
    } else if (weaponId === 'rifle') {
      this._playNoiseBurst(0.16, 'bandpass', 920, 0.7, 0.52, 3400);
      this._playTone('sawtooth', 260, 56, 0.1, 0.34);
    }
  }

  playEmptyClick() {
    this._playTone('square', 980, 440, 0.035, 0.08);
  }

  playReload(done = false) {
    if (done) {
      this._playTone('triangle', 420, 620, 0.06, 0.16);
      this._playNoiseBurst(0.06, 'bandpass', 1800, 2.0, 0.18);
    } else {
      this._playNoiseBurst(0.08, 'bandpass', 1300, 1.6, 0.16);
      this._playTone('triangle', 260, 190, 0.07, 0.12, 0.08);
    }
  }

  playHit(isMelee = false, isHeadshot = false) {
    if (isHeadshot) {
      this._playNoiseBurst(0.11, 'bandpass', 1400, 1.4, 0.32, 2600);
      this._playTone('sine', 960, 320, 0.1, 0.18);
    } else if (isMelee) {
      this._playNoiseBurst(0.14, 'lowpass', 620, 0.9, 0.36);
      this._playTone('triangle', 120, 42, 0.12, 0.28);
    } else {
      this._playNoiseBurst(0.08, 'bandpass', 900, 1.5, 0.2);
    }
  }

  playPlayerHurt() {
    this._playTone('sawtooth', 140, 52, 0.22, 0.28);
    this._playNoiseBurst(0.16, 'lowpass', 480, 1.0, 0.24);
  }

  _getSpatialPanGain(sourcePos, listener) {
    if (!sourcePos || !listener) return { vol: 1, pan: 0 };
    const dx = sourcePos.x - listener.pos.x;
    const dz = sourcePos.z - listener.pos.z;
    const dist = Math.hypot(dx, dz);
    const vol = Math.max(0.08, Math.min(1, 1 - dist / 34));
    const rightX = Math.cos(listener.camYaw || 0);
    const rightZ = -Math.sin(listener.camYaw || 0);
    const pan = dist > 0.2 ? Math.max(-0.9, Math.min(0.9, (dx * rightX + dz * rightZ) / dist)) : 0;
    return { vol, pan };
  }

  playZombieGrowl(kind = 'normal', sourcePos = null, listener = null) {
    if (!this.ctx || !this.unlocked) return;
    const { vol } = this._getSpatialPanGain(sourcePos, listener);
    if (kind === 'screamer') {
      this._playTone('sawtooth', 620, 1180, 0.65, 0.22 * vol);
      this._playTone('sawtooth', 580, 920, 0.8, 0.18 * vol, 0.05);
      this._playNoiseBurst(0.75, 'bandpass', 1600, 3.0, 0.24 * vol);
    } else if (kind === 'tank' || kind === 'special_warden' || kind === 'special_apex') {
      this._playTone('sawtooth', 95 + Math.random() * 20, 44, 0.55, 0.3 * vol);
      this._playNoiseBurst(0.45, 'lowpass', 420, 1.2, 0.24 * vol);
    } else if (kind === 'runner') {
      this._playTone('sawtooth', 260 + Math.random() * 60, 130, 0.24, 0.18 * vol);
      this._playNoiseBurst(0.22, 'bandpass', 980, 2.0, 0.15 * vol);
    } else {
      this._playTone('sawtooth', 135 + Math.random() * 40, 74, 0.38, 0.16 * vol);
      this._playNoiseBurst(0.32, 'bandpass', 520, 1.4, 0.12 * vol);
    }
  }

  playRadioStatic(duration = 1.6) {
    if (!this.ctx || !this.unlocked) return;
    this._playNoiseBurst(duration, 'bandpass', 2100, 2.8, 0.18);
    this._playTone('sine', 1020, 1020, 0.12, 0.12, 0.1);
    this._playTone('sine', 1480, 1480, 0.1, 0.1, 0.28);
    this._playTone('sine', 880, 620, 0.18, 0.1, duration - 0.25);
  }

  playMissionComplete() {
    this._playTone('triangle', 293.66, 293.66, 0.28, 0.16, 0);
    this._playTone('triangle', 349.23, 349.23, 0.28, 0.16, 0.18);
    this._playTone('triangle', 440.0, 440.0, 0.55, 0.18, 0.36);
  }

  playDoor() {
    this._playNoiseBurst(0.28, 'lowpass', 320, 1.8, 0.25, 680);
    this._playTone('sawtooth', 92, 60, 0.22, 0.12);
  }

  dispose() {
    if (this.radioInterval) clearInterval(this.radioInterval);
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
