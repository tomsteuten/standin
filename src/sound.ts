// Sound, made in the browser (no files). Starts only after the player's first click or tap.
// Room tone (a fridge hum, the hush outside) carries no story information, so it needs no caption.
// The phone and the knock do: the story always shows a caption for them too (CAPTIONS in content.ts).

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let fridge: GainNode | null = null;

export function startSound(on: boolean): void {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    buildRoomTone(ctx, master);
  }
  setSound(on);
}

export function setSound(on: boolean): void {
  if (!ctx || !master) return;
  if (on && ctx.state === 'suspended') void ctx.resume();
  master.gain.setTargetAtTime(on ? 0.55 : 0, ctx.currentTime, 0.4);
}

function buildRoomTone(ac: AudioContext, out: AudioNode): void {
  // Fridge: a low hum with a couple of harmonics, slowly breathing.
  const hum = ac.createGain();
  hum.gain.value = 0.05;
  hum.connect(out);
  fridge = hum;
  for (const [f, g] of [[50, 1], [100, 0.5], [150, 0.18]] as const) {
    const o = ac.createOscillator();
    o.frequency.value = f;
    const og = ac.createGain();
    og.gain.value = g;
    o.connect(og).connect(hum);
    o.start();
  }
  const lfo = ac.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ac.createGain();
  lfoGain.gain.value = 0.015;
  lfo.connect(lfoGain).connect(hum.gain);
  lfo.start();

  // Outside: filtered brown noise, like distant traffic and wind in the gums.
  const len = ac.sampleRate * 4;
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = last * 3.5;
  }
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 500;
  const ng = ac.createGain();
  ng.gain.value = 0.35;
  src.connect(lp).connect(ng).connect(out);
  src.start();
}

// ------------------------------------------------------------------ the phone and the door
let ringTimer = 0;
/** An Australian landline ring (400 + 425 Hz, ring-ring, pause), until stopped. */
export function ring(on: boolean): void {
  clearInterval(ringTimer);
  if (!on) return;
  const burst = () => {
    if (!ctx || !master) return;
    const t = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(master);
    for (const f of [400, 425]) {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      o.connect(g);
      o.start(t);
      o.stop(t + 1.1);
    }
    for (const [a, b] of [[0, 0.4], [0.6, 1.0]]) {
      g.gain.setValueAtTime(0.06, t + a);
      g.gain.setValueAtTime(0, t + b);
    }
  };
  burst();
  ringTimer = window.setInterval(burst, 3000);
}

/** Three knocks on a wooden door. */
export function knock(): void {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + 0.05;
  for (let i = 0; i < 3; i++) {
    const t = t0 + i * 0.32;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(60, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.16);
  }
}

/** A small wooden tick (a tap), or two soft rising notes (something noticed). Neither carries meaning on its own. */
export function tick(found = false): void {
  if (!ctx || !master) return;
  for (const [i, f] of (found ? [523, 784] : [330]).entries()) {
    const t = ctx.currentTime + i * 0.11;
    const o = ctx.createOscillator();
    o.type = found ? 'sine' : 'triangle';
    o.frequency.setValueAtTime(f, t);
    if (!found) o.frequency.exponentialRampToValueAtTime(180, t + 0.05);
    const g = ctx.createGain();
    const len = found ? 0.5 : 0.07;
    g.gain.setValueAtTime(found ? 0.1 : 0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + len);
  }
}

let outside = false;
/** Out on the verandah: no fridge, and crickets starting up in the grass. Atmosphere only, so no caption. */
export function outdoors(): void {
  if (!ctx || !master || !fridge || outside) return;
  outside = true;
  const t = ctx.currentTime;
  fridge.disconnect();
  for (const [f, rate, pan] of [[4300, 13, -0.5], [4720, 11, 0.6]] as const) {
    const o = ctx.createOscillator();
    o.frequency.value = f;
    const chirp = ctx.createGain(); // opened and closed by a fast wobble, then a slow one
    chirp.gain.value = 0;
    const wobble = ctx.createOscillator();
    wobble.frequency.value = rate;
    wobble.connect(chirp.gain);
    const slow = ctx.createGain();
    slow.gain.value = 0;
    const breath = ctx.createOscillator();
    breath.frequency.value = rate / 40;
    breath.connect(slow.gain);
    const level = ctx.createGain();
    level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(0.006, t + 5);
    const side = ctx.createStereoPanner();
    side.pan.value = pan;
    o.connect(chirp).connect(slow).connect(level).connect(side).connect(master);
    for (const n of [o, wobble, breath]) n.start();
  }
}
