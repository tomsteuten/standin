// The dollhouse kitchen test (?dollhouse): one room you turn in your hands. No walking.
// Drag to turn, tap anything to look closer, answer Val at eye level, and catch the one thing that changes.
// It is a two-minute test, so it saves nothing: a reload starts it again. It never touches the main game's save.
import * as THREE from 'three';
import './doll.css';
import { UI as SHARED } from '../content';
import { setSound, startSound, tick as tickSound } from '../sound';
import { loadSettings, saveSettings } from '../state';
import * as ui from '../ui';
import { CANVAS_LABEL, END, GOAL, HANG_ON, HINTS, LINES, LOOKS, OPENING, UI, VAL, VAL_BYE, valAsks } from './content';
import { DollRoom, print } from './room';
import { View, type Orbit } from './view';

declare const __BUILD__: string;
const BASE = import.meta.env.BASE_URL;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: object = {}, ...kids: (Node | string)[]) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
const rad = THREE.MathUtils.degToRad;
const canvas = $<HTMLCanvasElement>('scene');
const settings = loadSettings();
const touch = matchMedia('(pointer: coarse)').matches;
document.body.classList.add('doll');
document.body.classList.toggle('touch', touch);
document.body.classList.toggle('reduced', settings.reducedMotion);
canvas.setAttribute('aria-label', CANVAS_LABEL);

// ------------------------------------------------------------------ the story so far
/** start: looking around. calling: Val's up. find/tell: her question. spot: something's changed. bag: where from? */
type Phase = 'start' | 'calling' | 'find' | 'tell' | 'spot' | 'bag' | 'end';
type Mode = 'opening' | 'room' | 'close' | 'talk' | 'end';
let mode: Mode = 'opening';
let phase: Phase = 'start';
let phaseTime = 0;
let hintsShown = 0;
let clock = 0;
let calls = 0;
let nextCall = 0;
let closeId: string | null = null;
let answer = -1;
const looked = new Set<string>();
let bagSeen = false;
let photoNoticed = false;

function setPhase(p: Phase) {
  phase = p;
  phaseTime = 0;
  hintsShown = 0;
  syncAsk();
}

// ------------------------------------------------------------------ the picture
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.NoToneMapping; // the bake is already tone-mapped
const scene = new THREE.Scene();

function gradient(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = el('canvas', { width: w, height: h });
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
scene.background = gradient(4, 256, (g) => {
  const l = g.createLinearGradient(0, 0, 0, 256);
  for (const [k, c] of [[0, '#bcd9de'], [0.45, '#e6e6d6'], [1, '#f3dfbf']] as const) l.addColorStop(k, c);
  g.fillStyle = l;
  g.fillRect(0, 0, 4, 256);
});
/** A soft shadow to sit things on. */
function shadow(w: number, d: number, strength: number, edge: number): THREE.Mesh {
  const tex = gradient(128, 128, (g) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 128, 128);
    g.filter = `blur(${edge}px)`;
    g.fillStyle = `rgb(70 48 30 / ${strength})`;
    g.fillRect(edge * 2, edge * 2, 128 - edge * 4, 128 - edge * 4);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), print(tex));
  return m;
}

let room: DollRoom | null = null;
const prints: Record<string, THREE.Texture> = {};

// ------------------------------------------------------------------ where the camera goes
const HOME_YAW = 0.41;
/** The orbit that fits a w x h patch of the world on this screen. */
function fit(w: number, h: number, fov: number): number {
  const t = Math.tan(rad(fov) / 2) * 2;
  return Math.max(w / (t * view.camera.aspect), h / t);
}
function home(yaw = HOME_YAW): Orbit {
  const tall = view.camera.aspect < 1;
  // On a tall screen the corners run off the sides a little, so the things in the room stay big enough to tap.
  return { x: tall ? -0.18 : 0, y: 0.85, z: tall ? -0.55 : -0.7, yaw, pitch: rad(tall ? 39 : 33), dist: fit(tall ? 4.85 : 7.4, 5.9, 26), fov: 26, lift: 0 };
}
/** Looking closer: from which side, how steeply, and how much of the world to show. */
const CLOSE: Record<string, { yaw: number; pitch: number; w: number; h: number }> = {
  card: { yaw: 0, pitch: 62, w: 0.36, h: 0.4 },
  mug: { yaw: 0.05, pitch: 16, w: 0.34, h: 0.4 },
  calendar: { yaw: Math.PI, pitch: 5, w: 0.62, h: 1.35 },
  list: { yaw: 0, pitch: 6, w: 0.34, h: 0.68 },
  photo: { yaw: 0, pitch: 5, w: 0.36, h: 0.66 },
  bag: { yaw: 0.36, pitch: 24, w: 0.95, h: 1.2 },
};
function closeOrbit(id: string): Orbit {
  const c = CLOSE[id];
  const p = room!.hits.get(id)!.box.getCenter(new THREE.Vector3());
  const wide = innerHeight < 480;
  return { x: p.x, y: p.y, z: p.z, yaw: c.yaw, pitch: rad(c.pitch), dist: fit(c.w * (wide ? 2.4 : 1), wide ? c.h * 0.62 : c.h, 26), fov: 26, lift: wide ? 0 : 0.13 };
}
/** At eye level, standing at the sink, with Val across the fence. */
function valOrbit(): Orbit {
  return { x: 0.2, y: 1.36, z: -4.0, yaw: 0, pitch: rad(2), dist: fit(1.15, 1.9, 30), fov: 30, lift: innerHeight < 480 ? 0.2 : 0.14 };
}
const FREE = { yaw0: -Infinity, yaw1: Infinity, pitch0: rad(14), pitch1: rad(64) };
const view = new View({ x: 0, y: 0.85, z: -0.5, yaw: HOME_YAW + 1.1, pitch: rad(24), dist: 20, fov: 26, lift: 0 });

const secs = (s: number) => (settings.reducedMotion ? 0 : s);
async function goHome(yaw = HOME_YAW, s = 1.1) {
  const h = home(yaw);
  await view.go(h, secs(s));
  view.limits = { ...FREE, dist0: h.dist * 0.42, dist1: h.dist * 1.25 };
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  view.resize(innerWidth / innerHeight);
  if (view.moving || !room) return;
  if (mode === 'close' && closeId) view.now = closeOrbit(closeId);
  else if (mode === 'talk') view.now = valOrbit();
  else {
    const h = home(view.now.yaw);
    view.now = { ...h, pitch: view.now.pitch };
    view.limits = { ...FREE, dist0: h.dist * 0.42, dist1: h.dist * 1.25 };
  }
}
addEventListener('resize', resize);

// ------------------------------------------------------------------ the HUD
const hud = $('hud');
const ask = el('button', { id: 'ask', hidden: true });
const things = el('div', { id: 'things' });
const bubble = el('p', { id: 'bubble', hidden: true });
bubble.setAttribute('role', 'status');
const lookBox = el('section', { id: 'look', hidden: true });
lookBox.setAttribute('aria-labelledby', 'look-title');
hud.append(ask, things, bubble, lookBox);
document.querySelector('.corner')!.after(things); // Tab: the corner buttons, then the room

function syncAsk() {
  const text = phase === 'find' ? GOAL.find : phase === 'tell' ? GOAL.tell : phase === 'bag' ? GOAL.bag : '';
  const show = !!text && mode === 'room';
  if (show && ask.textContent !== text) {
    ask.textContent = text;
    ask.classList.remove('new');
    void ask.offsetWidth;
    ask.classList.add('new');
  }
  ask.hidden = !show;
}
ask.addEventListener('click', () => {
  if (phase === 'find' || phase === 'tell') void talkToVal();
  else if (phase === 'bag') void lookCloser('bag');
});

const thingButtons = new Map<string, HTMLButtonElement>();
function buildThings() {
  const order = ['val', ...Object.keys(CLOSE), ...Object.keys(LINES)];
  for (const id of order) {
    const label = id === 'val' ? VAL.label : (LOOKS[id] ?? LINES[id]).label;
    const b = el('button', {}, el('span', { textContent: label }));
    b.dataset.thing = id;
    b.addEventListener('click', () => use(id));
    b.addEventListener('focus', () => {
      // If its wall has sunk, turn the room to face it.
      const h = room!.hits.get(id)!;
      if (mode === 'room' && room!.isDown(h.wall) && b.matches(':focus-visible')) void goHome(view.now.yaw + Math.PI);
    });
    thingButtons.set(id, b);
    things.append(b);
  }
}
const present = (id: string) => (id === 'bag' ? room!.bag.visible : id === 'val' ? valUp() : true);
const v3 = new THREE.Vector3();
function screenPos(id: string): { x: number; y: number } | null {
  const h = room?.hits.get(id);
  if (!h) return null;
  h.box.getCenter(v3).project(view.camera);
  return v3.z > 1 ? null : { x: ((v3.x + 1) / 2) * innerWidth, y: ((1 - v3.y) / 2) * innerHeight };
}
function placeThings() {
  things.hidden = mode !== 'room';
  if (things.hidden || !things.contains(document.activeElement)) {
    for (const [id, b] of thingButtons) b.hidden = !present(id);
    return;
  }
  for (const [id, b] of thingButtons) {
    b.hidden = !present(id);
    const p = screenPos(id);
    if (p) b.style.transform = `translate(${THREE.MathUtils.clamp(p.x, 60, innerWidth - 60)}px, ${THREE.MathUtils.clamp(p.y, 90, innerHeight - 90)}px)`;
  }
}

let bubbleTimer = 0;
function say(id: string, x: number, y: number) {
  const l = LINES[id];
  bubble.replaceChildren(el('b', { textContent: l.label }), l.say);
  bubble.hidden = true;
  void bubble.offsetWidth; // restart the pop
  bubble.hidden = false;
  const w = bubble.offsetWidth;
  const h = bubble.offsetHeight;
  bubble.style.left = `${THREE.MathUtils.clamp(x - w / 2, 10, innerWidth - w - 10)}px`;
  bubble.style.top = `${y - h - 26 > 70 ? y - h - 26 : y + 30}px`;
  clearTimeout(bubbleTimer);
  bubbleTimer = window.setTimeout(() => (bubble.hidden = true), 3200);
}
function ripple(x: number, y: number) {
  const r = el('div', { className: 'ripple' });
  r.style.left = `${x}px`;
  r.style.top = `${y}px`;
  document.body.append(r);
  setTimeout(() => r.remove(), 700);
}

// ------------------------------------------------------------------ doing things
function use(id: string, x?: number, y?: number) {
  if (view.moving && mode !== 'room') return;
  if (id === 'val' || (id === 'window' && phase === 'calling')) return void talkToVal();
  if (CLOSE[id]) return void lookCloser(id);
  tickSound();
  const p = x === undefined ? screenPos(id) : { x, y: y! };
  if (p) say(id, p.x, p.y);
}

async function lookCloser(id: string) {
  const changedPhoto = id === 'photo' && room!.bag.visible;
  const news = (id === 'bag' && !bagSeen) || (changedPhoto && !photoNoticed);
  tickSound(news);
  mode = 'close';
  closeId = id;
  bubble.hidden = true;
  lookBox.hidden = true;
  $('toast').hidden = true;
  ui.clearCaptions();
  syncAsk();
  if (id === 'bag') bagSeen = true;
  if (changedPhoto) photoNoticed = true;
  looked.add(id);
  const o = closeOrbit(id);
  view.limits = { yaw0: -Infinity, yaw1: Infinity, pitch0: -1, pitch1: 1.5, dist0: 0.1, dist1: 40 };
  await view.go(o, secs(0.95));
  if (closeId !== id || mode !== 'close') return;
  const yaw = view.now.yaw;
  view.limits = { yaw0: yaw - 0.5, yaw1: yaw + 0.5, pitch0: Math.max(0.02, o.pitch - 0.3), pitch1: o.pitch + 0.3, dist0: o.dist * 0.6, dist1: o.dist * 1.2 };
  const l = changedPhoto ? LOOKS.photo_changed : LOOKS[id];
  const lines = changedPhoto && !bagSeen ? LOOKS.photo_changed_first.say : l.say;
  const back = el('button', { className: 'primary', id: 'look-back', textContent: UI.back });
  back.addEventListener('click', () => void stepBack());
  lookBox.replaceChildren(el('h2', { id: 'look-title', textContent: l.title }), ...lines.map((t) => el('p', { textContent: t })), back);
  lookBox.hidden = false;
  back.focus({ preventScroll: true });
}

async function stepBack() {
  if (mode !== 'close') return;
  const id = closeId!;
  tickSound();
  lookBox.hidden = true;
  closeId = null;
  mode = 'room';
  if (id === 'calendar' && phase === 'find') setPhase('tell');
  if (id === 'bag' && phase === 'spot') setPhase('bag');
  const over = bagSeen && photoNoticed;
  if (over) setPhase('end');
  syncAsk();
  canvas.focus({ preventScroll: true });
  // Step back to the side you were looking from, so the room hasn't moved behind your back.
  await goHome(id === 'calendar' ? view.now.yaw + 0.5 : HOME_YAW);
  if (over && mode === 'room') {
    mode = 'end';
    syncAsk();
    await ui.card(END);
    location.reload();
  }
}

const valUp = () => phase === 'calling' || phase === 'find' || phase === 'tell' || mode === 'talk';
async function talkToVal() {
  if (mode === 'talk' || !valUp()) return;
  const again = phase !== 'calling';
  const knows = looked.has('calendar');
  mode = 'talk';
  bubble.hidden = true;
  $('toast').hidden = true;
  ui.clearCaptions();
  syncAsk();
  view.limits = { yaw0: -Infinity, yaw1: Infinity, pitch0: -1, pitch1: 1.5, dist0: 0.1, dist1: 60 };
  await view.go(valOrbit(), secs(1.5));
  const [pick] = await ui.talk(valAsks(knows, again));
  if (!knows && pick === HANG_ON) {
    mode = 'room';
    setPhase('find');
  } else {
    answer = pick;
    // Your back's to the room. This is when the house moves.
    room!.bag.visible = true;
    (room!.pics.get('photo')!.material as THREE.MeshBasicMaterial).map = prints.photo_left;
    await ui.talk(VAL_BYE);
    mode = 'room';
    setPhase('spot');
  }
  canvas.focus({ preventScroll: true });
  await goHome(HOME_YAW, 1.5);
}

/** Time only counts while you're free to look around. */
function storyTick(dt: number) {
  if (mode !== 'room') return;
  clock += dt;
  phaseTime += dt;
  if (phase === 'start' && !view.moving && (clock > 13 || (looked.size >= 2 && clock > 5))) {
    setPhase('calling');
    nextCall = 0;
  }
  if (phase === 'calling' && phaseTime >= nextCall) {
    ui.caption(VAL.calls[Math.min(calls++, VAL.calls.length - 1)], 5000);
    nextCall = phaseTime + 11;
  }
  const hints = phase === 'find' || phase === 'spot' || phase === 'bag' ? HINTS[phase] : [];
  const h = hints[hintsShown];
  if (h && phaseTime > h[0]) {
    hintsShown++;
    ui.caption(h[1], 6500);
  }
}

// ------------------------------------------------------------------ fingers, mouse, keys
const caster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const at = new THREE.Vector3();
/** What's under this point: the nearest thing the ray meets, or a story thing within a fingertip of it. */
function pick(x: number, y: number): string | null {
  if (!room) return null;
  ndc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2);
  caster.setFromCamera(ndc, view.camera);
  let best: string | null = null;
  let bestD = Infinity;
  let near: string | null = null;
  let nearD = touch ? 30 : 14;
  for (const h of room.hits.values()) {
    if (room.isDown(h.wall) || !present(h.id)) continue;
    if (caster.ray.intersectBox(h.box, at)) {
      const d = at.distanceTo(caster.ray.origin);
      if (d < bestD) { bestD = d; best = h.id; }
    }
    if (CLOSE[h.id] || h.id === 'val') {
      const p = screenPos(h.id);
      const d = p ? Math.hypot(p.x - x, p.y - y) : Infinity;
      if (d < nearD) { nearD = d; near = h.id; }
    }
  }
  if (!best || !near || CLOSE[best] || best === 'val') return best ?? near;
  // Touching the kettle means the kettle, even with the mug a fingertip away; whichever is closer to the finger wins.
  const p = screenPos(best);
  return p && Math.hypot(p.x - x, p.y - y) < nearD ? best : near;
}

const fingers = new Map<number, { x: number; y: number }>();
let downAt = { x: 0, y: 0, t: 0 };
let dragged = false;
let pinch = 0;
let speed = 0;
let lastMove = 0;
function gap(): number {
  const [a, b] = [...fingers.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
}
canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'room' && mode !== 'close') return;
  try { canvas.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ }
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  view.hold();
  if (fingers.size === 1) {
    downAt = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    dragged = false;
    speed = 0;
    lastMove = e.timeStamp;
  } else if (fingers.size === 2) {
    dragged = true;
    pinch = gap();
  }
});
canvas.addEventListener('pointermove', (e) => {
  const f = fingers.get(e.pointerId);
  if (!f) {
    if (e.pointerType === 'mouse' && (mode === 'room' || mode === 'close')) canvas.classList.toggle('over', !!pick(e.clientX, e.clientY));
    return;
  }
  const dx = e.clientX - f.x;
  const dy = e.clientY - f.y;
  if (fingers.size === 1) {
    if (!dragged && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 9) return;
    if (!dragged) {
      dragged = true;
      bubble.hidden = true;
      canvas.classList.add('dragging');
    }
    // Right across a phone turns the room a bit over a third of the way round.
    const k = 2.6 / Math.min(innerWidth, 620);
    view.turn(-dx * k, dy * k * 0.7);
    const dt = Math.max(8, e.timeStamp - lastMove) / 1000;
    speed = speed * 0.6 + ((-dx * k) / dt) * 0.4;
    lastMove = e.timeStamp;
  }
  f.x = e.clientX;
  f.y = e.clientY;
  if (fingers.size === 2) {
    const g = gap();
    if (g > 0 && pinch > 0) view.zoom(pinch / g);
    pinch = g;
  }
});
function up(e: PointerEvent) {
  if (!fingers.delete(e.pointerId)) return;
  canvas.classList.remove('dragging');
  if (fingers.size) return;
  if (dragged) {
    if (mode === 'room' && !settings.reducedMotion && e.timeStamp - lastMove < 60) view.flick(speed);
    return;
  }
  if (e.type === 'pointerup' && e.timeStamp - downAt.t < 600) tap(e.clientX, e.clientY);
}
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (mode === 'room' || mode === 'close') view.zoom(Math.exp(e.deltaY * 0.0012));
}, { passive: false });

function tap(x: number, y: number) {
  if (view.moving) return;
  const id = pick(x, y);
  ripple(x, y);
  if (mode === 'close') {
    if (id && CLOSE[id] && id !== closeId) use(id);
    else if (id !== closeId) void stepBack();
    return;
  }
  if (id) use(id, x, y);
  else bubble.hidden = true;
}

addEventListener('keydown', (e) => {
  if (ui.busy() || (mode !== 'room' && mode !== 'close')) return;
  const by = { ArrowLeft: [0.26, 0], ArrowRight: [-0.26, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[e.key];
  if (by) {
    e.preventDefault();
    if (settings.reducedMotion || by[1]) view.turn(by[0], by[1]);
    else view.flick(by[0] * 5);
  } else if (e.key === '+' || e.key === '=') view.zoom(0.88);
  else if (e.key === '-') view.zoom(1.14);
  else if (e.key === 'Escape') {
    if (!$('settings').hidden) $('settings').hidden = true;
    else void stepBack();
  }
});

// ------------------------------------------------------------------ settings and the opening card
function syncSettings() {
  document.body.classList.toggle('reduced', settings.reducedMotion);
  const b = $('btn-sound');
  b.textContent = settings.sound ? '🔊' : '🔇';
  b.setAttribute('aria-pressed', String(settings.sound));
  b.setAttribute('aria-label', `${SHARED.sound}: ${settings.sound ? 'on' : 'off'}`);
  $('set-motion-label').textContent = SHARED.motion;
  $<HTMLInputElement>('set-motion').checked = settings.reducedMotion;
}
$('btn-sound').addEventListener('click', () => {
  settings.sound = !settings.sound;
  saveSettings(settings);
  startSound(settings.sound);
  setSound(settings.sound);
  syncSettings();
});
$('btn-settings').addEventListener('click', () => ($('settings').hidden = !$('settings').hidden));
$('set-motion').addEventListener('change', () => {
  settings.reducedMotion = $<HTMLInputElement>('set-motion').checked;
  saveSettings(settings);
  syncSettings();
});

$('op-kicker').textContent = OPENING.kicker;
$('op-account').textContent = OPENING.account;
$('op-lines').replaceChildren(...OPENING.lines.map((t) => el('p', { textContent: t })));
$('op-build').textContent = __BUILD__;
const begin = $<HTMLButtonElement>('begin');
begin.textContent = SHARED.loading;
begin.addEventListener('click', () => {
  startSound(settings.sound);
  $('opening').hidden = true;
  hud.hidden = false;
  mode = 'room';
  canvas.focus({ preventScroll: true });
  ui.toast(touch ? UI.howTouch : UI.howMouse, 8000);
  void goHome(HOME_YAW, 2.4); // the room turns as you come in: it's a thing you can turn
});

// ------------------------------------------------------------------ every frame
let valDrop = 0.5; // how far she's stooped, in metres
let time = 0;
function tick(dt: number) {
  time += dt;
  view.update(dt);
  if (!room) return;
  storyTick(dt);
  const still = settings.reducedMotion;
  room.updateWalls(view.camera.position, dt, still);
  const goal = valUp() ? 0 : 0.46;
  valDrop = still ? goal : valDrop + (goal - valDrop) * (1 - Math.exp(-5 * dt));
  const stooped = valDrop / 0.46;
  room.val.position.set(still ? 0 : 0.16 * stooped * Math.sin(time * 0.7), -valDrop + (still ? 0 : 0.008 * Math.sin(time * 2.1)), 0);
  room.val.rotation.y = still ? 0 : 0.035 * Math.sin(time * 0.9);
  const waving = phase === 'calling' && mode === 'room';
  const wave = still ? 0 : waving ? 0.3 * Math.sin(time * 7) : 0.04 * Math.sin(time * 1.3);
  room.arm.rotation.z = wave + stooped * 0.9;
  placeThings();
}
let last = performance.now();
function frame(now: number) {
  requestAnimationFrame(frame);
  tick(Math.min(0.05, (now - last) / 1000));
  last = now;
  renderer.render(scene, view.camera);
}

async function boot() {
  const tex = new THREE.TextureLoader();
  const load = (name: string, file: string) => tex.loadAsync(`${BASE}img/${file}.webp`).then((t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.flipY = false; // glTF UV convention
    prints[name] = t;
  });
  try {
    const [r] = await Promise.all([
      DollRoom.load(`${BASE}models/doll_kitchen.glb`),
      ...['calendar', 'list', 'card', 'mug'].map((n) => load(n, `doll_${n}`)),
      load('photo', 'doll_photo_stayed'), load('photo_left', 'doll_photo_left'),
    ]);
    for (const [id, m] of r.pics) {
      const p = print(prints[id]);
      if (id === 'photo') p.color.setScalar(1.3); // it's printed darker than the paper round it
      m.material = p;
    }
    const under = shadow(7.6, 10.6, 0.5, 14);
    under.position.set(0, -0.36, -1.7);
    under.renderOrder = -1;
    const b = shadow(0.72, 1.05, 0.62, 12);
    b.rotation.y = rad(-62);
    b.position.set(-1.62, 0.017, 0.88);
    r.bag.add(b);
    r.bag.visible = false;
    room = r;
    scene.add(under, r.root);
    buildThings();
    resize();
    begin.disabled = false;
    begin.textContent = OPENING.begin;
    document.body.dataset.ready = '1';
  } catch (err) {
    console.error(err);
    begin.textContent = UI.loadFailed;
  }
}

// ------------------------------------------------------------------ test hooks (no effect on play)
declare global { interface Window { __doll: unknown } }
window.__doll = {
  get mode() { return mode; },
  get phase() { return phase; },
  get close() { return closeId; },
  get answer() { return answer; },
  get bag() { return room?.bag.visible ?? false; },
  get moving() { return view.moving; },
  get view() { return { ...view.now }; },
  screenPos,
  pick,
  isDown: (s: 'n' | 's' | 'e' | 'w' | 'y') => room?.isDown(s) ?? false,
  /** Turn the room to this yaw at once. */
  face(yaw: number) { view.now.yaw = yaw; view.place(); tick(0.5); },
  /** Run forward in fixed steps, without waiting for frames. */
  step(seconds: number) { for (let t = 0; t < seconds; t += 0.05) tick(0.05); },
};

syncSettings();
resize();
requestAnimationFrame(frame);
void boot();
