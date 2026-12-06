// Room tone, made in the browser (no files): a fridge hum and the hush of a suburban morning.
// Starts only after the player's first click or tap. Carries no story information, so it needs no caption.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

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
