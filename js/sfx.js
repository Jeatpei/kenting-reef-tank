// js/sfx.js — 療癒水底氣泡音、撒飼料水波聲、珍珠叮噹與深海白噪音（純 Web Audio，零外部音檔）

export class ReefAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambienceOn = false;
    this._ambNode = null;
    this._bubbleLoop = null;
  }

  _ensure() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.muted && this.ambienceOn) this.toggleAmbience(false);
  }

  playWaterPlop() {
    if (this.muted) return;
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.08);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.09, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playBubblePop(pitch = 1) {
    if (this.muted) return;
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(840 * pitch, now + 0.065);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.055, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playPearlChime() {
    if (this.muted) return;
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1174.66].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.06);
      g.gain.setValueAtTime(0.001, now + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.075, now + i * 0.06 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.28);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.3);
    });
  }

  playBreedFanfare() {
    if (this.muted) return;
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.08);
      g.gain.setValueAtTime(0.001, now + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.085, now + i * 0.08 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.42);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.45);
    });
  }

  toggleAmbience(force = null) {
    const next = force === null ? !this.ambienceOn : force;
    if (next && this.muted) return false;
    this.ambienceOn = next;

    if (!this.ambienceOn) {
      if (this._ambNode) { try { this._ambNode.stop(); } catch {} this._ambNode = null; }
      if (this._bubbleLoop) { clearInterval(this._bubbleLoop); this._bubbleLoop = null; }
      return false;
    }

    const ctx = this._ensure();
    if (!ctx) return false;

    // Warm deep underwater low-pass water rumble
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.992 * b0 + w * 0.04;
      b1 = 0.97 * b1 + b0 * 0.08;
      data[i] = b1 * 0.6;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;

    const gain = ctx.createGain();
    gain.gain.value = 0.08;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    this._ambNode = src;

    // Occasional soft underwater bubble bloop
    this._bubbleLoop = setInterval(() => {
      if (!this.ambienceOn || this.muted) return;
      if (Math.random() < 0.65) {
        this.playBubblePop(0.75 + Math.random() * 0.55);
      }
    }, 1100);

    return true;
  }
}
