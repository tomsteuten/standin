// The dollhouse (?dollhouse): rooms you turn in your hands. No walking. The kitchen in the morning, then the verandah at dusk.
// Drag to turn, tap anything to look closer, answer people at eye level, and catch the one thing that changes.
// It saves nothing yet: a reload starts it again. It never touches the first-person game's save.
// ?dollhouse=verandah starts at dusk.
import * as THREE from 'three';
import './doll.css';
import { UI as SHARED } from '../content';
import { knock, outdoors, setSound, startSound, tick as tickSound } from '../sound';
import { loadSettings, saveSettings } from '../state';
import * as ui from '../ui';
import {
  CANVAS_LABEL, DAD_AFTER, DAD_GATE, DINNER, END, EVENING, GOAL, HANG_ON, HINTS, OPENING, UI, V_GOAL, V_HINTS, VAL_BYE, dadAsks, valAsks,
} from './content';
import { DollRoom, print, type Hit } from './room';
import { KITCHEN, VERANDAH, type Place, type Shot } from './sets';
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
/** The same shape in both rooms. start: looking around. calling: somebody wants you. find/tell: their question.
 *  spot: something's changed. Then, in the kitchen, bag: where from? On the verandah, tea: Dad's ready to go in. */
type Phase = 'start' | 'calling' | 'find' | 'tell' | 'spot' | 'bag' | 'tea' | 'end';
type Mode = 'opening' | 'room' | 'close' | 'talk' | 'end';
let mode: Mode = 'opening';
let phase: Phase = 'start';
let here: Place = new URLSearchParams(location.search).get('dollhouse') === 'verandah' ? VERANDAH : KITCHEN;
let phaseTime = 0;
let hintsShown = 0;
let clock = 0;
let calls = 0;
let nextCall = 0;
let closeId: string | null = null;
let answer = -1;
const looked = new Set<string>();
/** What changed while your back was turned: the bag in the kitchen, the gate on the verandah. */
let changed = false;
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
function sky(stops: Place['sky']) {
  scene.background = gradient(4, 256, (g) => {
    const l = g.createLinearGradient(0, 0, 0, 256);
    for (const [k, c] of stops) l.addColorStop(k, c);
    g.fillStyle = l;
    g.fillRect(0, 0, 4, 256);
  });
  document.body.style.background = stops[stops.length - 1][1];
}
sky(here.sky);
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
/** The orbit that fits a w x h patch of the world on this screen. */
function fit(w: number, h: number, fov: number): number {
  const t = Math.tan(rad(fov) / 2) * 2;
  return Math.max(w / (t * view.camera.aspect), h / t);
}
function orbit(s: Shot, lift = 0): Orbit {
  const fov = s.fov ?? 26;
  return { x: s.x, y: s.y, z: s.z, yaw: s.yaw, pitch: rad(s.pitch), dist: fit(s.w, s.h, fov), fov, lift };
}
const homeYaw = () => here.home.tall.yaw;
function home(yaw = homeYaw()): Orbit {
  return { ...orbit(view.camera.aspect < 1 ? here.home.tall : here.home.wide), yaw };
}
/** On a phone held sideways the words sit beside the picture, not under it. */
const flat = () => innerHeight < 480;
function closeOrbit(id: string): Orbit {
  const c = here.close[id];
  const { x, y, z } = room!.hits.get(id)!.box.getCenter(new THREE.Vector3());
  return flat() ? orbit({ ...c, x, y, z, w: c.w * 2.4, h: c.h * 0.62 }) : orbit({ ...c, x, y, z }, 0.13);
}
const talkOrbit = (): Orbit => orbit(here.person.shot, here.person.lift + (flat() ? 0.06 : 0));
const FREE = { yaw0: -Infinity, yaw1: Infinity, pitch0: rad(14), pitch1: rad(64) };
const view = new View({ x: 0, y: 0.85, z: -0.5, yaw: homeYaw() + 1.1, pitch: rad(24), dist: 20, fov: 26, lift: 0 });

const secs = (s: number) => (settings.reducedMotion ? 0 : s);
async function goHome(yaw = homeYaw(), s = 1.1) {
  const h = home(yaw);
  await view.go(h, secs(s));
  view.limits = { ...FREE, dist0: h.dist * 0.42, dist1: h.dist * 1.25 };
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  view.resize(innerWidth / innerHeight);
  if (view.moving || !room) return;
  if (mode === 'close' && closeId) view.now = closeOrbit(closeId);
  else if (mode === 'talk') view.now = talkOrbit();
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

const GOALS: Partial<Record<Place['id'], Partial<Record<Phase, string>>>> = { kitchen: GOAL, verandah: V_GOAL };
function syncAsk() {
  const text = GOALS[here.id]?.[phase] ?? '';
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
  if (personUp()) void talkTo();
  else if (phase === 'bag') void lookCloser('bag');
});

const thingButtons = new Map<string, HTMLButtonElement>();
function buildThings() {
  thingButtons.clear();
  things.replaceChildren();
  const order = new Set([here.person.id, ...Object.keys(here.close), ...Object.keys(here.lines)]);
  for (const id of order) {
    const label = id === here.person.id ? here.person.label : (here.looks[id] ?? here.lines[id]).label;
    const b = el('button', {}, el('span', { textContent: label }));
    b.dataset.thing = id;
    b.addEventListener('click', () => use(id));
    b.addEventListener('focus', () => {
      // If its wall has sunk, or it faces away, turn the room round to it.
      if (mode === 'room' && outOfReach(room!.hits.get(id)!) && b.matches(':focus-visible')) void goHome(view.now.yaw + Math.PI);
    });
    thingButtons.set(id, b);
    things.append(b);
  }
}
const outOfReach = (h: Hit) => room!.outOfReach(h, view.camera.position);
const present = (id: string) =>
  id === 'bag' || id === 'gate_open' ? changed : id === 'gate' ? !changed : id === 'val' ? personUp() : true;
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
  const l = here.lines[id];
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
  if (personUp() && (id === here.person.id || (here === KITCHEN && id === 'window' && phase === 'calling'))) return void talkTo();
  if (here.close[id]) return void lookCloser(id);
  tickSound();
  const p = x === undefined ? screenPos(id) : { x, y: y! };
  if (p) say(id, p.x, p.y);
}

async function lookCloser(id: string) {
  const changedPhoto = id === 'photo' && changed;
  const news = (id === 'bag' && !bagSeen) || (id === 'gate_open' && phase === 'spot') || (changedPhoto && !photoNoticed);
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
  const l = changedPhoto ? here.looks.photo_changed : here.looks[id];
  const lines = changedPhoto && !bagSeen ? here.looks.photo_changed_first.say : l.say;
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
  if (id === ANSWER[here.id] && phase === 'find') setPhase('tell');
  if (id === 'bag' && phase === 'spot') setPhase('bag');
  if (id === 'gate_open' && phase === 'spot') setPhase('tea');
  const over = here === KITCHEN && bagSeen && photoNoticed;
  if (over) setPhase('end');
  syncAsk();
  canvas.focus({ preventScroll: true });
  // Step back to the side you were looking from, so the room hasn't moved behind your back.
  await goHome(id === ANSWER[here.id] ? view.now.yaw + 0.5 : homeYaw());
  if (over && mode === 'room') {
    mode = 'end';
    syncAsk();
    await evening();
  }
}
/** What tells you the answer in each room. It's always on the side you can't see when you come in. */
const ANSWER = { kitchen: 'calendar', verandah: 'letter' };

/** Is there somebody waiting to talk to you? */
const personUp = () => mode === 'talk' || ['calling', 'find', 'tell', 'tea'].includes(phase);
/** Look somebody in the eye. The camera drops to them, and your back is to the rest of the room. */
async function faceThem() {
  mode = 'talk';
  bubble.hidden = true;
  $('toast').hidden = true;
  ui.clearCaptions();
  syncAsk();
  view.limits = { yaw0: -Infinity, yaw1: Infinity, pitch0: -1, pitch1: 1.5, dist0: 0.1, dist1: 60 };
  await view.go(talkOrbit(), secs(1.5));
}

async function talkTo() {
  if (mode === 'talk' || !personUp()) return;
  if (phase === 'tea') return dinner();
  const again = phase !== 'calling';
  const knows = looked.has(ANSWER[here.id]);
  await faceThem();
  const [pick] = await ui.talk(here === KITCHEN ? valAsks(knows, again) : dadAsks(knows, again));
  if (!knows && pick === HANG_ON) {
    mode = 'room';
    setPhase('find');
  } else {
    answer = pick;
    change(); // your back's to the room: this is when the house moves
    if (here === KITCHEN) await ui.talk(VAL_BYE);
    else {
      dadLooksAway = true;
      await ui.talk(DAD_AFTER);
    }
    mode = 'room';
    setPhase('spot');
  }
  canvas.focus({ preventScroll: true });
  await goHome(homeYaw(), 1.5);
}
function change() {
  changed = true;
  room!.part('PROP_bag').visible = true;
  if (here === KITCHEN) (room!.pics.get('photo')!.material as THREE.MeshBasicMaterial).map = prints.photo_left;
  else room!.part('PROP_gate').rotation.y = rad(78);
}

// ------------------------------------------------------------------ evening
async function evening() {
  // It has been loading since the kitchen was ready, so there's usually nothing to wait for. If it failed, try again here.
  knock();
  for (let panel = EVENING; ; panel = { ...EVENING, button: UI.roomFailed }) {
    const next = loadPlace(VERANDAH);
    const read = ui.card(panel);
    const go = $<HTMLButtonElement>('card-go');
    if (!loaded.has('verandah')) {
      go.disabled = true;
      go.textContent = SHARED.loading;
    }
    const r = await next.catch(() => null);
    go.disabled = false;
    go.textContent = r ? EVENING.button! : UI.roomFailed;
    go.focus();
    await read;
    if (!r) continue;
    enter(VERANDAH, r);
    mode = 'room';
    startEvening();
    canvas.focus({ preventScroll: true });
    view.now = { ...home(homeYaw() - 1.0), pitch: rad(24) };
    return void goHome(homeYaw(), 2.4);
  }
}
/** Dad's already on the step, and he'd like you to come over. */
function startEvening() {
  setPhase('calling');
  calls = 0;
  nextCall = 4;
  outdoors();
}
async function dinner() {
  dadLooksAway = false;
  await faceThem();
  await ui.talk(DAD_GATE);
  mode = 'end';
  setPhase('end');
  await ui.card(DINNER);
  await ui.card(END);
  location.assign(`${location.pathname}?dollhouse`);
}

/** Time only counts while you're free to look around. */
function storyTick(dt: number) {
  if (mode !== 'room') return;
  clock += dt;
  phaseTime += dt;
  if (here === KITCHEN && phase === 'start' && !view.moving && (clock > 13 || (looked.size >= 2 && clock > 5))) {
    setPhase('calling');
    nextCall = 0;
  }
  if (phase === 'calling' && phaseTime >= nextCall) {
    const c = here.person.calls;
    ui.caption(c[Math.min(calls++, c.length - 1)], 5000);
    nextCall = phaseTime + 11;
  }
  const all: Partial<Record<Phase, readonly (readonly [number, string])[]>> = here === KITCHEN ? HINTS : V_HINTS;
  const hints = all[phase] ?? [];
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
    if (outOfReach(h) || !present(h.id)) continue;
    if (caster.ray.intersectBox(h.box, at)) {
      const d = at.distanceTo(caster.ray.origin);
      if (d < bestD) { bestD = d; best = h.id; }
    }
    if (here.close[h.id] || h.id === here.person.id) {
      const p = screenPos(h.id);
      const d = p ? Math.hypot(p.x - x, p.y - y) : Infinity;
      if (d < nearD) { nearD = d; near = h.id; }
    }
  }
  if (!best || !near || here.close[best] || best === here.person.id) return best ?? near;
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
    if (id && here.close[id] && id !== closeId) use(id);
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
  if (here === VERANDAH) startEvening();
  void goHome(homeYaw(), 2.4); // the room turns as you come in: it's a thing you can turn
});

// ------------------------------------------------------------------ every frame
let valDrop = 0.5; // how far she's stooped, in metres
let dadLooksAway = false;
let time = 0;
function tick(dt: number) {
  time += dt;
  view.update(dt);
  if (!room) return;
  storyTick(dt);
  const still = settings.reducedMotion;
  room.updateWalls(view.camera.position, dt, still);
  if (here === KITCHEN) moveVal(dt, still);
  else moveDad(dt, still);
  placeThings();
}
function moveVal(dt: number, still: boolean) {
  const goal = personUp() ? 0 : 0.46;
  const val = room!.part('ACTOR_val');
  valDrop = still ? goal : valDrop + (goal - valDrop) * (1 - Math.exp(-5 * dt));
  const stooped = valDrop / 0.46;
  val.position.set(still ? 0 : 0.16 * stooped * Math.sin(time * 0.7), -valDrop + (still ? 0 : 0.008 * Math.sin(time * 2.1)), 0);
  val.rotation.y = still ? 0 : 0.035 * Math.sin(time * 0.9);
  const waving = phase === 'calling' && mode === 'room';
  const wave = still ? 0 : waving ? 0.3 * Math.sin(time * 7) : 0.04 * Math.sin(time * 1.3);
  room!.part('ARM_val').rotation.z = wave + stooped * 0.9;
}
/** Dad watches the sky, and turns to you when he wants you, or when you're talking. */
function moveDad(dt: number, still: boolean) {
  const head = room!.part('HEAD_dad');
  const you = Math.atan2(Math.sin(view.now.yaw), Math.cos(view.now.yaw));
  const atYou = !dadLooksAway && (mode === 'talk' || phase === 'calling') && Math.abs(you) < 1.7;
  const turn = atYou ? THREE.MathUtils.clamp(you, -0.95, 0.95) : -0.62;
  const tip = atYou ? 0 : -0.16;
  const k = still ? 1 : 1 - Math.exp(-3 * dt);
  head.rotation.order = 'YXZ';
  head.rotation.y += (turn - head.rotation.y) * k;
  head.rotation.x += (tip - head.rotation.x) * k;
  head.rotation.z = still ? 0 : 0.02 * Math.sin(time * 0.8);
}
let last = performance.now();
function frame(now: number) {
  requestAnimationFrame(frame);
  tick(Math.min(0.05, (now - last) / 1000));
  last = now;
  renderer.render(scene, view.camera);
}

// ------------------------------------------------------------------ loading rooms, and moving into one
const loading = new Map<Place['id'], Promise<DollRoom>>();
const loaded = new Set<Place['id']>();
const textures = new THREE.TextureLoader();
/** Fetch a room and everything printed in it. Asking twice gives the same one; after a failure, asking again tries again. */
function loadPlace(p: Place): Promise<DollRoom> {
  const old = loading.get(p.id);
  if (old) return old;
  const job = (async () => {
    const [r] = await Promise.all([
      DollRoom.load(`${BASE}models/${p.file}.glb`, p.planes, p.glint),
      ...p.prints.map(async ([name, file]) => {
        const t = await textures.loadAsync(`${BASE}img/${file}.webp`);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        t.flipY = false; // glTF UV convention
        prints[name] = t;
      }),
    ]);
    for (const [id, m] of r.pics) {
      const ink = print(prints[id]);
      if (id === 'photo') ink.color.setScalar(1.3); // it's printed darker than the paper round it
      m.material = ink;
    }
    const b = shadow(0.72, 1.05, 0.62, 12);
    b.rotation.y = rad(p.bag.turn);
    b.position.set(p.bag.x, 0.017, p.bag.z);
    const bag = r.part('PROP_bag');
    bag.add(b);
    bag.visible = false;
    const under = shadow(p.shadow.w, p.shadow.d, 0.5, 14);
    under.position.set(0, -0.36, p.shadow.z);
    under.renderOrder = -1;
    r.root.add(under);
    return r;
  })();
  loading.set(p.id, job);
  job.then(() => loaded.add(p.id), () => loading.delete(p.id));
  return job;
}
function enter(p: Place, r: DollRoom) {
  if (room) {
    scene.remove(room.root);
    room.dispose();
  }
  here = p;
  room = r;
  changed = false;
  sky(p.sky);
  scene.add(r.root);
  buildThings();
  resize();
}

async function boot() {
  try {
    enter(here, await loadPlace(here));
    begin.disabled = false;
    begin.textContent = OPENING.begin;
    document.body.dataset.ready = '1';
    // The verandah comes down behind the kitchen, so it isn't part of the first load. If it fails, evening() tries again.
    loadPlace(VERANDAH).catch(() => {});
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
  get place() { return here.id; },
  get changed() { return changed; },
  get nextRoom() { return loaded.has('verandah'); },
  get moving() { return view.moving; },
  get view() { return { ...view.now }; },
  screenPos,
  pick,
  isDown: (s: 'n' | 's' | 'e' | 'w' | 'y') => room?.isDown(s) ?? false,
  /** Turn the room to this yaw at once. */
  face(yaw: number) { view.hold(); view.now.yaw = yaw; view.place(); tick(0.5); },
  /** Run forward in fixed steps, without waiting for frames. */
  step(seconds: number) { for (let t = 0; t < seconds; t += 0.05) tick(0.05); },
};

syncSettings();
resize();
requestAnimationFrame(frame);
void boot();
