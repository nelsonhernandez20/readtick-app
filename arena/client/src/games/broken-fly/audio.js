// Música y efectos sintetizados: no hay archivos de audio.
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const CHORDS = [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 10]];

export class Sound {
  constructor() { this.muted = false; this.step = 0; this.root = 45; this.intensity = 0; }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = C.createGain(); this.master.gain.value = this.muted ? 0 : 0.5;
    const comp = C.createDynamicsCompressor(); this.master.connect(comp).connect(C.destination);
    this.music = C.createGain(); this.music.gain.value = 0.42;
    this.filter = C.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 900;
    this.music.connect(this.filter).connect(this.master);
    this.delay = C.createDelay(1); this.delay.delayTime.value = 0.32;
    const fb = C.createGain(); fb.gain.value = 0.35;
    this.delay.connect(fb).connect(this.delay); this.delay.connect(this.music);
    const len = C.sampleRate, buf = this.noise = C.createBuffer(1, len, len), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // viento según la velocidad
    const w = C.createBufferSource(); w.buffer = buf; w.loop = true;
    this.windF = C.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.Q.value = 0.7;
    this.wind = C.createGain(); this.wind.gain.value = 0;
    w.connect(this.windF).connect(this.wind).connect(this.master); w.start();
    this.next = C.currentTime + 0.1;
    setInterval(() => this.schedule(), 40);
  }

  toggle() { this.muted = !this.muted; if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.5, this.ctx.currentTime, 0.03); return this.muted; }
  pause(p) { if (this.ctx) p ? this.ctx.suspend() : this.ctx.resume(); }

  tone(type, f0, f1, t, dur, vol, out = this.master) {
    const C = this.ctx, o = C.createOscillator(), g = C.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
    return g;
  }
  hiss(freq, q, t, dur, vol, f1 = freq, out = this.master) {
    const C = this.ctx, s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain();
    s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.4, dur + 0.05);
  }

  schedule() {
    const C = this.ctx; if (C.state !== 'running') return;
    if (this.next < C.currentTime) this.next = C.currentTime + 0.05;
    const s16 = 60 / 152 / 4;
    while (this.next < C.currentTime + 0.15) {
      const s = this.step % 16, bar = Math.floor(this.step / 16), ch = CHORDS[Math.floor(bar / 2) % 4], t = this.next, k = this.intensity;
      if (s % 4 === 0) this.tone('sine', 150, 42, t, 0.2, 0.9, this.music);
      if (s % 8 === 4) this.hiss(1900, 0.8, t, 0.13, 0.5, 1200, this.music);
      if (s % 2 === 0 || k > 0.6) this.hiss(8000, 1.2, t, 0.035, s % 4 === 2 ? 0.3 : 0.12, 8000, this.music);
      if (s % 4 !== 0) this.tone('sawtooth', midi(this.root - 12 + ch[0]), midi(this.root - 12 + ch[0]), t, 0.11, 0.26, this.music);
      const arp = [0, 2, 1, 3, 2, 0, 3, 1][this.step % 8];
      if (s % 2 === 0 || k > 0.35) this.tone('square', midi(this.root + 24 + ch[arp]), midi(this.root + 24 + ch[arp]), t, 0.12, 0.075, this.music).connect(this.delay);
      if (s === 0 && bar % 2 === 0) for (const n of ch) this.tone('triangle', midi(this.root + 12 + n), midi(this.root + 12 + n), t, s16 * 30, 0.09, this.music);
      if (bar % 8 > 3 && [0, 3, 6, 10, 12].includes(s)) this.tone('triangle', midi(this.root + 36 + ch[(s + bar) % 4]), midi(this.root + 36 + ch[(s + bar) % 4]), t, 0.25, 0.13, this.music).connect(this.delay);
      this.step++; this.next += s16;
    }
  }

  update(speed, danger) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime; this.intensity = Math.min(1, speed / 55);
    this.filter.frequency.setTargetAtTime((900 + this.intensity * 6500) * (1 - danger * 0.75), t, 0.2);
    this.wind.gain.setTargetAtTime(Math.min(0.22, (speed / 60) ** 2 * 0.2), t, 0.1);
    this.windF.frequency.setTargetAtTime(350 + speed * 18, t, 0.1);
  }

  play(name, k = 0) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    switch (name) {
      case 'jump': this.tone('triangle', 240, 620, t, 0.16, 0.28); break;
      case 'airjump': this.tone('triangle', 380, 980, t, 0.18, 0.28); this.hiss(1800, 1, t, 0.15, 0.15, 4000); break;
      case 'land': this.tone('sine', 130, 45, t, 0.16, 0.5); this.hiss(500, 0.7, t, 0.1, 0.3); break;
      case 'perfect': [0, 7, 12].forEach((n, i) => this.tone('square', midi(72 + n + Math.min(k, 8)), midi(72 + n + Math.min(k, 8)), t + i * 0.05, 0.16, 0.12)); break;
      case 'spark': this.tone('sine', midi(84 + (k % 8) * 2), midi(84 + (k % 8) * 2), t, 0.14, 0.2); break;
      case 'zip': this.hiss(900, 2, t, 0.32, 0.5, 5200); this.tone('sawtooth', 180, 900, t, 0.22, 0.13); break;
      case 'nova': this.tone('sawtooth', 70, 900, t, 0.7, 0.28); this.hiss(300, 0.6, t, 0.9, 0.7, 5000); break;
      case 'deny': this.tone('square', 150, 110, t, 0.09, 0.1); break;
      case 'portal': [0, 3, 7, 12, 15, 19].forEach((n, i) => this.tone('triangle', midi(60 + n), midi(60 + n), t + i * 0.07, 0.7, 0.2)); this.hiss(200, 0.5, t, 1.4, 0.6, 7000); break;
      case 'death': this.tone('sawtooth', 320, 30, t, 1.1, 0.35); this.hiss(1500, 0.6, t, 1.1, 0.5, 70); break;
    }
  }
}
