// All sounds synthesised via Web Audio API — no external files needed.

let _ctx: AudioContext | null = null;

function ac(): AudioContext {
  if (!_ctx) _ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
  return _ctx;
}

export function resumeAudio() {
  if (_ctx?.state === "suspended") _ctx.resume();
}

function out(vol: number): GainNode {
  const c = ac();
  const g = c.createGain();
  g.gain.value = vol;
  g.connect(c.destination);
  return g;
}

function noise(duration: number): AudioBufferSourceNode {
  const c = ac();
  const len = Math.ceil(c.sampleRate * duration);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  return src;
}

// ── Racket hit (normal) ───────────────────────────────────────────────────────
export function playHit(speed: number) {
  const c = ac(); const t = c.currentTime;
  const g = out(0.0);
  const freq = 280 + speed * 18;
  const vol  = Math.min(0.55, 0.28 + speed * 0.014);

  // Pitched click
  const osc = c.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.4, t + 0.08);
  osc.connect(g);

  // Noise crack
  const ns = noise(0.1);
  const bp = c.createBiquadFilter();
  bp.type = "bandpass"; bp.frequency.value = freq * 1.2; bp.Q.value = 1.2;
  ns.connect(bp); bp.connect(g);

  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);

  osc.start(t); osc.stop(t + 0.11);
  ns.start(t);  ns.stop(t + 0.11);
}

// ── Smash ─────────────────────────────────────────────────────────────────────
export function playSmash() {
  const c = ac(); const t = c.currentTime;

  // Low thud
  const g1 = out(0.6);
  const osc = c.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(140, t);
  osc.frequency.exponentialRampToValueAtTime(35, t + 0.22);
  osc.connect(g1);
  g1.gain.setValueAtTime(0.6, t);
  g1.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
  osc.start(t); osc.stop(t + 0.25);

  // High crack
  const g2 = out(0.45);
  const ns = noise(0.18);
  const hp = c.createBiquadFilter();
  hp.type = "highpass"; hp.frequency.value = 1800;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass"; lp.frequency.value = 6000;
  ns.connect(hp); hp.connect(lp); lp.connect(g2);
  g2.gain.setValueAtTime(0.45, t);
  g2.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
  ns.start(t); ns.stop(t + 0.19);
}

// ── Wall / ceiling bounce ─────────────────────────────────────────────────────
export function playWall() {
  const c = ac(); const t = c.currentTime;
  const g = out(0.18);
  const osc = c.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(680, t);
  osc.frequency.exponentialRampToValueAtTime(420, t + 0.07);
  osc.connect(g);
  g.gain.setValueAtTime(0.18, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  osc.start(t); osc.stop(t + 0.1);
}

// ── Player loses a life ───────────────────────────────────────────────────────
export function playLifeLost() {
  const c = ac(); const t = c.currentTime;

  // Three descending "wah" pulses
  [0, 0.18, 0.36].forEach((delay, i) => {
    const g = out(0.28 - i * 0.04);
    const osc = c.createOscillator();
    osc.type = "sawtooth";
    const f0 = 380 - i * 55;
    osc.frequency.setValueAtTime(f0, t + delay);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.48, t + delay + 0.22);

    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(900, t + delay);
    lp.frequency.exponentialRampToValueAtTime(180, t + delay + 0.22);

    osc.connect(lp); lp.connect(g);
    g.gain.setValueAtTime(0.28 - i * 0.04, t + delay);
    g.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.26);
    osc.start(t + delay); osc.stop(t + delay + 0.28);
  });
}

// ── Set / round start ─────────────────────────────────────────────────────────
export function playGameStart() {
  const c = ac(); const t = c.currentTime;

  // Ascending C major arpeggio: C4 E4 G4 C5
  const notes = [261.63, 329.63, 392.0, 523.25];
  notes.forEach((freq, i) => {
    const delay = i * 0.115;
    const g = out(0.22);
    const osc = c.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = freq;

    // Slight detune for richness
    const osc2 = c.createOscillator();
    osc2.type = "sine";
    osc2.frequency.value = freq * 2;

    osc.connect(g); osc2.connect(g);
    g.gain.setValueAtTime(0, t + delay);
    g.gain.linearRampToValueAtTime(0.22, t + delay + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.32);
    osc.start(t + delay); osc.stop(t + delay + 0.36);
    osc2.start(t + delay); osc2.stop(t + delay + 0.36);
  });
}

// ── Match / set win ───────────────────────────────────────────────────────────
export function playWin() {
  const c = ac(); const t = c.currentTime;

  // Fanfare melody: short, punchy, major key
  const melody: [number, number, number][] = [
    [392.0,  0.00, 0.12],
    [392.0,  0.13, 0.12],
    [392.0,  0.26, 0.12],
    [523.25, 0.39, 0.22],
    [440.0,  0.62, 0.12],
    [493.88, 0.75, 0.12],
    [523.25, 0.88, 0.40],
  ];

  melody.forEach(([freq, delay, dur]) => {
    const g = out(0.28);
    const osc = c.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = freq;

    const osc2 = c.createOscillator();
    osc2.type = "sine";
    osc2.frequency.value = freq * 1.5;

    osc.connect(g); osc2.connect(g);
    g.gain.setValueAtTime(0, t + delay);
    g.gain.linearRampToValueAtTime(0.28, t + delay + 0.03);
    g.gain.setValueAtTime(0.28, t + delay + dur - 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + delay + dur + 0.05);
    osc.start(t + delay);  osc.stop(t + delay + dur + 0.08);
    osc2.start(t + delay); osc2.stop(t + delay + dur + 0.08);
  });
}
