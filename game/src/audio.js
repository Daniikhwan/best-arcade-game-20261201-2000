// VOID RUSH — all sound is synthesised with WebAudio: no audio files.
// Short SFX (shoot, explosion, hit, power-up, wave clear) plus a quiet
// bass-and-arp loop that steps on the game's own clock.
export class AudioSys {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicOn = false;
    this.beat = 0;
    this.nextBeat = 0;
    // A minor-key bass line and a bright arp, one bar of 8th notes at 132 BPM.
    this.bassNotes = [55, 0, 55, 0, 65.41, 0, 49, 0, 55, 0, 55, 0, 82.41, 0, 73.42, 0];
    this.arpNotes = [220, 261.63, 329.63, 392, 329.63, 261.63, 220, 261.63];
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.musicOn = true;
      this.nextBeat = this.ctx.currentTime + 0.1;
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, lowpass) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = lowpass;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  shoot() { this.tone(880, 0.07, 'square', 0.06, 320); }
  enemyShoot() { this.tone(240, 0.12, 'sawtooth', 0.05, 140); }
  explosion(big) {
    this.noise(big ? 0.5 : 0.28, big ? 0.5 : 0.3, big ? 900 : 1400);
    this.tone(big ? 120 : 180, big ? 0.4 : 0.22, 'sine', 0.35, 40);
  }
  hit() {
    this.noise(0.2, 0.4, 800);
    this.tone(200, 0.25, 'sawtooth', 0.25, 60);
  }
  dash() { this.noise(0.14, 0.18, 3200); }
  powerup() {
    this.tone(523.25, 0.09, 'sine', 0.2);
    setTimeout(() => this.tone(783.99, 0.12, 'sine', 0.2), 70);
  }
  waveClear() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => setTimeout(() => this.tone(f, 0.14, 'triangle', 0.22), i * 90));
  }
  bossWarn() {
    this.tone(110, 0.5, 'sawtooth', 0.3, 55);
    setTimeout(() => this.tone(110, 0.5, 'sawtooth', 0.3, 55), 550);
  }
  gameOver() {
    [392, 311.13, 233.08, 155.56].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'triangle', 0.22), i * 220));
  }

  /** Advance the music loop; call once per frame with the audio clock. */
  update() {
    if (!this.ctx || this.muted || !this.musicOn) return;
    const beatLen = 60 / 132 / 2;
    while (this.nextBeat < this.ctx.currentTime + 0.12) {
      const i = this.beat % 16;
      const bass = this.bassNotes[i];
      if (bass) {
        const t0 = this.nextBeat;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = bass;
        g.gain.setValueAtTime(0.16, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + beatLen * 0.9);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t0);
        osc.stop(t0 + beatLen);
      }
      if (i % 2 === 0) {
        const arp = this.arpNotes[(this.beat / 2) % 8];
        const t0 = this.nextBeat;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = arp * 2;
        g.gain.setValueAtTime(0.05, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + beatLen * 0.8);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t0);
        osc.stop(t0 + beatLen);
      }
      this.beat += 1;
      this.nextBeat += beatLen;
    }
  }
}
