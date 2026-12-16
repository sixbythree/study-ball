// Small synthesized sounds, so every turn and press has a feel to it.
// No audio files: everything is made with the Web Audio API.

const Sound = {
  ctx: null,
  on: localStorage.getItem("studyball.sound") !== "off",

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
  },

  setOn(on) {
    this.on = on;
    localStorage.setItem("studyball.sound", on ? "on" : "off");
  },

  ready() {
    this.unlock();
    return this.on && this.ctx && this.ctx.state !== "closed";
  },

  tone(freq, dur, { type = "sine", gain = 0.12, delay = 0, to = null, attack = 0.005 } = {}) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  },

  // A short dry click, like an encoder detent
  tick() {
    this.tone(2400, 0.025, { type: "square", gain: 0.035 });
    this.tone(900, 0.03, { type: "triangle", gain: 0.05 });
    if (navigator.vibrate) navigator.vibrate(6);
  },

  // The top cap going down onto its springs
  down() {
    this.tone(180, 0.09, { type: "sine", gain: 0.18, to: 70 });
  },

  up() {
    this.tone(320, 0.05, { type: "sine", gain: 0.06, to: 420 });
  },

  holdReady() {
    this.tone(520, 0.12, { type: "triangle", gain: 0.08, to: 880 });
  },

  correct(mult = 1) {
    const base = [523.25, 659.25, 783.99, 1046.5];
    const notes = base.slice(0, 1 + Math.min(mult, 3));
    notes.forEach((f, i) => this.tone(f, 0.18, { type: "triangle", gain: 0.11, delay: i * 0.07 }));
    if (navigator.vibrate) navigator.vibrate([12, 40, 12]);
  },

  wrong() {
    this.tone(220, 0.22, { type: "sine", gain: 0.12, to: 150 });
    this.tone(233, 0.22, { type: "triangle", gain: 0.05, to: 160, delay: 0.02 });
    if (navigator.vibrate) navigator.vibrate(60);
  },

  open() {
    this.tone(300, 0.18, { type: "sine", gain: 0.08, to: 700 });
  },

  roundEnd(stars) {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    notes.slice(0, 2 + stars).forEach((f, i) =>
      this.tone(f, 0.28, { type: "triangle", gain: 0.1, delay: i * 0.11 })
    );
  },

  levelUp() {
    [659.25, 783.99, 987.77, 1318.5].forEach((f, i) =>
      this.tone(f, 0.22, { type: "square", gain: 0.04, delay: 0.35 + i * 0.08 })
    );
  },
};
