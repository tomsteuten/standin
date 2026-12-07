import * as THREE from 'three';
import './style.css';
import { CARDS, HINTS, OPENING, SCENE_LABEL, UI } from './content';
import { Player } from './player';
import { startSound, setSound, ring } from './sound';
import { atBeat, clearSave, fresh, loadSettings, restore, save, saveSettings, type State } from './state';
import { Story } from './story';
import * as ui from './ui';
import { loadRoom } from './world/loadRoom';
import { World } from './world/world';

const BASE = import.meta.env.BASE_URL;
const REACH = 2.6; // metres: how close you must be to look at something closely

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('scene');
const settings = loadSettings();

// Playtest switch: ?beat=N opens the day at the start of beat N (1-4), as if the earlier beats went as expected.
const beatParam = Number(new URLSearchParams(location.search).get('beat'));
let state: State = beatParam >= 1 && beatParam <= 4 ? atBeat(beatParam) : restore();
let kitchenReady = false;
let houseReady = false;

// ------------------------------------------------------------------ renderer
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping; // the bake is already tone-mapped
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xd7e6f1);
const world = new World(scene);

const player = new Player(canvas, { reducedMotion: () => settings.reducedMotion, onTap: (x, y) => tapAt(x, y) });
ui.bindPlayer(
  () => { player.enabled = false; player.releaseInput(); },
  () => { if (!ui.busy()) player.enabled = true; },
);

const photoTex: { stayed: THREE.Texture | null; left: THREE.Texture | null } = { stayed: null, left: null };
const story = new Story({
  state: () => state,
  save: () => save(state),
  world,
  player,
  base: BASE,
  houseReady: () => houseReady,
  reducedMotion: () => settings.reducedMotion,
  photoTex,
  restart,
});

function resize() {
  const w = innerWidth;
  const h = innerHeight;
  renderer.setSize(w, h, false);
  player.resize(w, h);
  const portraitPhone = w < h && matchMedia('(pointer: coarse)').matches;
  if (!portraitPhone) $('rotate-hint').hidden = true;
  else if (!rotateHintShown && !$('hud').hidden) {
    rotateHintShown = true;
    $('rotate-hint').hidden = false;
    setTimeout(() => ($('rotate-hint').hidden = true), 6000);
  }
}
let rotateHintShown = false;
addEventListener('resize', resize);
resize();

// ------------------------------------------------------------------ loading: the kitchen first, the rest behind it
const texLoader = new THREE.TextureLoader();
function loadTex(file: string) {
  return texLoader.loadAsync(BASE + file).then((t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.flipY = false; // glTF UV convention
    return t;
  });
}

/** Where the player stands when the game opens (a fresh day, a ?beat switch, or a save). */
function placeFromState() {
  if (state.started) player.place(state.pos[0], state.pos[1], state.yaw);
  else story.placeForBeat(state.beat);
}

function canBegin() {
  // A fresh morning starts in the kitchen; anything later needs the whole house.
  return kitchenReady && (houseReady || (state.beat === 1 && !state.started));
}
function updateBegin() {
  const begin = $<HTMLButtonElement>('begin');
  if (!canBegin()) return;
  begin.disabled = false;
  begin.textContent = state.started ? OPENING.resume : OPENING.begin;
  $('restart').hidden = !state.started;
}

async function boot() {
  const begin = $<HTMLButtonElement>('begin');
  try {
    const [kitchen, a, b] = await Promise.all([
      loadRoom(BASE + 'models/kitchen.glb'),
      loadTex(CARDS.photo.image!),
      loadTex(CARDS.photo_changed.image!),
    ]);
    photoTex.stayed = a;
    photoTex.left = b;
    world.add(kitchen);
    kitchenReady = true;
    player.colliders = world.colliders;
    if (state.beat === 1 && !state.started) placeFromState();
    story.apply();
    updateBegin();

    const house = await loadRoom(BASE + 'models/house.glb');
    world.add(house);
    houseReady = true;
    player.colliders = world.colliders;
    if (!player.enabled && $('hud').hidden) placeFromState();
    story.houseLoaded();
    updateBegin();
    document.body.dataset.ready = '1';
  } catch (err) {
    console.error(err);
    begin.textContent = UI.loadFailed;
  }
}

// ------------------------------------------------------------------ opening card
function fillOpening() {
  $('op-kicker').textContent = OPENING.kicker;
  $('op-account').textContent = OPENING.account;
  $('op-lines').replaceChildren(...OPENING.lines.map((l) => Object.assign(document.createElement('p'), { textContent: l })));
  $('restart').textContent = OPENING.restart;
  $('begin').textContent = UI.loading;
}

function startGame() {
  if (!canBegin()) return;
  $('opening').hidden = true;
  $('hud').hidden = false;
  if (!state.started) placeFromState();
  state.started = true;
  save(state);
  startSound(settings.sound);
  player.enabled = true;
  const touch = matchMedia('(pointer: coarse)').matches;
  ui.toast(touch ? HINTS.touch : HINTS.desktop, 7000);
  canvas.setAttribute('aria-label', touch ? SCENE_LABEL.touch : SCENE_LABEL.desktop);
  player.restStick();
  resize(); // shows the "turn sideways" hint once, on a portrait phone
  canvas.focus();
  void story.start();
}

function restart() {
  clearSave();
  ring(false);
  state = fresh();
  if (beatParam) history.replaceState(null, '', location.pathname); // a restart is a fresh day, not the switch
  story.resetTimers();
  ui.clearCaptions();
  story.apply();
  story.placeForBeat(1);
  startGame();
}

$('begin').addEventListener('click', startGame);
$('restart').addEventListener('click', restart);

// ------------------------------------------------------------------ targeting and inspecting
const ray = new THREE.Raycaster();
ray.far = REACH;
const centre = new THREE.Vector2(0, 0);
let target: string | null = null;

function pick(ndc: THREE.Vector2): string | null {
  ray.setFromCamera(ndc, player.camera);
  ray.layers.enableAll();
  const candidates = [...world.interactables].filter(([id]) => story.available(id));
  // Hit boxes are invisible; Raycaster ignores .visible, so this still works.
  const hit = ray.intersectObjects(candidates.map(([, m]) => m), false)[0];
  if (!hit) return null;
  // Walls, furniture and closed doors in front of it hide it.
  if (world.wallDistance(ray.ray.origin, ray.ray.direction, hit.distance) < hit.distance - 0.02) return null;
  return candidates.find(([, m]) => m === hit.object)?.[0] ?? null;
}

function tapAt(x: number, y: number) {
  if (ui.busy()) return;
  const id = pick(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1));
  if (id) void story.interact(id);
  else ripple(x, y);
}

/** A tap on nothing still answers: a small ring where the finger was. */
function ripple(x: number, y: number) {
  const r = document.createElement('span');
  r.className = settings.reducedMotion ? 'ripple still' : 'ripple';
  r.style.left = `${x}px`;
  r.style.top = `${y}px`;
  document.body.append(r);
  setTimeout(() => r.remove(), 600);
}

$('target').addEventListener('click', () => target && void story.interact(target));
addEventListener('keydown', (e) => {
  if (!player.enabled || ui.busy() || !target) return;
  // Enter and Space belong to a focused button (sound, settings); E always means "look closely".
  const onControl = (document.activeElement as HTMLElement | null)?.matches?.('button, input');
  if (e.code === 'KeyE' || ((e.code === 'Enter' || e.code === 'Space') && !onControl)) {
    e.preventDefault();
    void story.interact(target);
  }
});

// ------------------------------------------------------------------ settings
function syncSettingsUI() {
  const s = $<HTMLButtonElement>('btn-sound');
  s.setAttribute('aria-pressed', String(settings.sound));
  s.textContent = settings.sound ? '\u{1F50A}' : '\u{1F507}';
  s.setAttribute('aria-label', `${UI.sound}: ${settings.sound ? 'on' : 'off'}`);
  $<HTMLInputElement>('set-motion').checked = settings.reducedMotion;
}
$('btn-sound').addEventListener('click', () => {
  settings.sound = !settings.sound;
  saveSettings(settings);
  startSound(settings.sound);
  setSound(settings.sound);
  syncSettingsUI();
});
$('set-motion').addEventListener('change', (e) => {
  settings.reducedMotion = (e.target as HTMLInputElement).checked;
  saveSettings(settings);
});
$('btn-settings').addEventListener('click', () => {
  const p = $('settings');
  p.hidden = !p.hidden;
  if (!p.hidden) player.releaseInput();
});
$('set-motion-label').textContent = UI.motion;

// ------------------------------------------------------------------ loop
const clock = new THREE.Clock();
let saveTimer = 0;
function frame() {
  const real = clock.getDelta();
  // Movement takes small steps (no walking through walls after a stall). The story keeps real time,
  // even on a slow phone, so Val and the phone arrive when the words say; a long stall (a hidden tab) still counts as 1 s.
  const dt = Math.min(real, 0.1);
  const storyDt = Math.min(real, 1);
  player.colliders = world.colliders;
  player.update(dt);
  player.camera.updateMatrixWorld();
  world.update(dt, settings.reducedMotion);
  if (kitchenReady && player.enabled) {
    target = pick(centre);
    const t = $('target');
    t.hidden = !target;
    if (target) t.textContent = story.label(target);
    $('crosshair').classList.toggle('on', !!target);
    story.tick(storyDt);
    saveTimer += storyDt;
    if (saveTimer > 2) {
      saveTimer = 0;
      state.pos = [player.x, player.z];
      state.yaw = player.yaw;
      save(state);
    }
  } else if (!player.enabled) {
    $('target').hidden = true;
    $('crosshair').classList.remove('on');
  }
  renderer.render(scene, player.camera);
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ test hooks (no effect on play)
declare global {
  interface Window { __standin: unknown }
}
window.__standin = {
  get state() { return state; },
  get player() { return { x: player.x, z: player.z, yaw: player.yaw, pitch: player.pitch, enabled: player.enabled }; },
  get target() { return target; },
  lookAtThing(id: string) {
    const m = world.interactables.get(id) ?? world.swaps.get(id);
    if (!m) return false;
    player.lookAt(new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()));
    return true;
  },
  place(x: number, z: number, yaw: number) { player.place(x, z, yaw); },
  turn(rad: number) { player.place(player.x, player.z, player.yaw + rad); },
  inspect: (id: string) => story.interact(id),
  doorOpen: (id: string) => world.doorOpen(id),
  get colliders() { return world.colliders.length; },
};

fillOpening();
syncSettingsUI();
frame();
void boot();
