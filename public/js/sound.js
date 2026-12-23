// Ambient sound for the Inn, made on the fly with Web Audio (no sound files):
// a low fire with crackles near the hearth, and the murmur of the room, which grows with the crowd.
// Off by default; the choice is remembered on this computer.

let ctx = null, master = null, murmur = null, fire = null, crackleTimer = 0;

function noiseBuffer(c, seconds = 2, brown = false) {
  const b = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
  }
  return b;
}
function loop(c, buf) { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; }

function build() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  // fire: brown-noise rumble through a low-pass, breathing slowly
  fire = ctx.createGain(); fire.gain.value = 0.35; fire.connect(master);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.connect(fire);
  loop(ctx, noiseBuffer(ctx, 4, true)).connect(lp);
  const lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.frequency.value = 0.13; lfoG.gain.value = 0.12; lfo.connect(lfoG); lfoG.connect(fire.gain); lfo.start();
  // murmur: three bands of noise in the range of voices, each swelling on its own slow cycle
  murmur = ctx.createGain(); murmur.gain.value = 0; murmur.connect(master);
  const white = noiseBuffer(ctx, 3);
  for (const [f, q, rate] of [[380, 1.6, 0.31], [720, 2.2, 0.23], [1250, 3, 0.41]]) {
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0.35; bp.connect(g); g.connect(murmur);
    loop(ctx, white).connect(bp);
    const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = rate; og.gain.value = 0.22; o.connect(og); og.connect(g.gain); o.start();
  }
  crackle();
}
// short bright pops, a few a second, at random
function crackle() {
  if (!ctx) return;
  if (sound.on && ctx.state === 'running') {
    const n = 1 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const t = ctx.currentTime + Math.random() * 0.25, s = ctx.createBufferSource(), len = 0.01 + Math.random() * 0.03;
      s.buffer = noiseBuffer(ctx, len); const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800 + Math.random() * 2500;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12 + Math.random() * 0.2, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      s.connect(hp); hp.connect(g); g.connect(fire); s.start(t);
    }
  }
  crackleTimer = setTimeout(crackle, 150 + Math.random() * 600);
}

export const sound = {
  on: (() => { try { return localStorage.getItem('ogg_sound') === 'on'; } catch { return false; } })(),
  toggle(state) {
    this.on = !this.on;
    try { localStorage.setItem('ogg_sound', this.on ? 'on' : 'off'); } catch {}
    if (this.on && !ctx) build();
    if (ctx && ctx.state === 'suspended') ctx.resume();
    this.update(state);
  },
  // called on each redraw: volume follows the switch, the murmur follows how many guests are in
  update(state) {
    // browsers only allow sound after a click, so a saved "on" waits for the first one
    if (!ctx) { if (this.on && !this.waiting) { this.waiting = true; window.addEventListener('pointerdown', () => { if (!ctx) build(); this.update(state); }, { once: true }); } return; }
    const t = ctx.currentTime;
    master.gain.setTargetAtTime(this.on ? 0.55 : 0, t, 0.4);
    if (!state) return;
    const guests = state.tokens.filter((k) => k.kind === 'npc' && k.npc && k.npc.state !== 'resting').length + Object.keys(state.players || {}).length;
    const lvl = state.tavern?.open || guests > 1 ? Math.min(1, guests / 14) : 0;
    murmur.gain.setTargetAtTime(lvl * 0.5, t, 1.5);
  },
};
