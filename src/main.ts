import * as THREE from 'three';
import './style.css';
import { END_OF_SLICE, HINTS, INSPECT, LABELS, NOTICE_PHOTO, OPENING, UI, type InspectId } from './content';
import { Player } from './player';
import { startSound, setSound } from './sound';
import { clearSave, fresh, loadSettings, restore, save, saveSettings, type State } from './state';
import { loadRoom, type Room } from './world/loadRoom';

const BASE = import.meta.env.BASE_URL;
const REACH = 2.6; // metres: how close you must be to look at something closely

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('scene');
const settings = loadSettings();
let state: State = restore();
let room: Room | null = null;

// ------------------------------------------------------------------ renderer
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping; // the bake is already tone-mapped
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xd7e6f1);

const player = new Player(canvas, { reducedMotion: () => settings.reducedMotion, onTap: (x, y) => tapAt(x, y) });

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

// ------------------------------------------------------------------ textures for the photo
const texLoader = new THREE.TextureLoader();
const photoTex: Record<'stayed' | 'left', THREE.Texture | null> = { stayed: null, left: null };
function loadTex(file: string) {
  return texLoader.loadAsync(BASE + file).then((t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.flipY = false; // glTF UV convention
    return t;
  });
}
function showPhoto() {
  const mesh = room?.swaps.get('photo');
  const t = state.photoChanged ? photoTex.left : photoTex.stayed;
  if (!mesh || !t) return;
  const m = mesh.material as THREE.MeshBasicMaterial;
  m.map = t;
  m.color.set(0xd9d4ca); // sit the print into the room's morning light
  m.needsUpdate = true;
}

// ------------------------------------------------------------------ loading
async function boot() {
  const begin = $<HTMLButtonElement>('begin');
  try {
    const [r, a, b] = await Promise.all([
      loadRoom(BASE + 'models/kitchen.glb'),
      loadTex(INSPECT.photo.image!),
      loadTex(INSPECT.photo_changed.image!),
    ]);
    room = r;
    photoTex.stayed = a;
    photoTex.left = b;
    scene.add(r.root);
    player.colliders = r.colliders;
    if (state.started) player.place(state.pos[0], state.pos[1], state.yaw);
    else player.place(r.spawn.x, r.spawn.z, r.spawn.yaw);
    showPhoto();
    begin.disabled = false;
    begin.textContent = state.started ? OPENING.resume : OPENING.begin;
    $('restart').hidden = !state.started;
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
  if (!room) return;
  $('opening').hidden = true;
  $('hud').hidden = false;
  state.started = true;
  save(state);
  startSound(settings.sound);
  player.enabled = true;
  const touch = matchMedia('(pointer: coarse)').matches;
  toast(touch ? HINTS.touch : HINTS.desktop, 7000);
  resize(); // shows the "turn sideways" hint once, on a portrait phone
  canvas.focus();
}

$('begin').addEventListener('click', startGame);
$('restart').addEventListener('click', () => {
  clearSave();
  state = fresh();
  if (room) player.place(room.spawn.x, room.spawn.z, room.spawn.yaw);
  showPhoto();
  startGame();
});

// ------------------------------------------------------------------ targeting and inspecting
const ray = new THREE.Raycaster();
ray.far = REACH;
const centre = new THREE.Vector2(0, 0);
let target: string | null = null;

function pick(ndc: THREE.Vector2): string | null {
  if (!room) return null;
  ray.setFromCamera(ndc, player.camera);
  ray.layers.enableAll();
  const meshes = [...room.interactables.values()];
  // Hit boxes are invisible; Raycaster ignores .visible, so this still works.
  const hit = ray.intersectObjects(meshes, false)[0];
  if (!hit) return null;
  for (const [id, m] of room.interactables) if (m === hit.object) return id;
  return null;
}

function tapAt(x: number, y: number) {
  const id = pick(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1));
  if (id) inspect(id);
}

function inspect(id: string) {
  let key = id as InspectId;
  if (id === 'photo') {
    if (state.photoChanged) { key = 'photo_changed'; noticePhoto(); } else state.sawPhoto = true;
  }
  if (id === 'card') state.readCard = true;
  save(state);
  const c = INSPECT[key];
  if (!c) return;
  $('insp-title').textContent = c.title;
  const img = $<HTMLImageElement>('insp-img');
  img.hidden = !c.image;
  if (c.image) { img.src = BASE + c.image; img.alt = c.alt ?? ''; }
  $('insp-body').replaceChildren(...c.body.map((l) => Object.assign(document.createElement('p'), { textContent: l })));
  $('inspect').classList.toggle('card', key === 'card');
  player.enabled = false;
  player.releaseInput();
  const dlg = $<HTMLDialogElement>('inspect');
  dlg.showModal();
  $('insp-close').focus();
}

$('inspect').addEventListener('close', () => {
  player.enabled = true;
  if (state.noticedPhoto) setTimeout(showEndOfSlice, 2500);
});
$('insp-close').addEventListener('click', () => $<HTMLDialogElement>('inspect').close());
$('target').addEventListener('click', () => target && inspect(target));
addEventListener('keydown', (e) => {
  if (!player.enabled) return;
  if ((e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') && target) {
    e.preventDefault();
    inspect(target);
  }
});

// ------------------------------------------------------------------ the photo changes while you aren't looking
const frustum = new THREE.Frustum();
const projView = new THREE.Matrix4();
const photoPos = new THREE.Vector3();
let unseenFor = 0;
let watchingFor = 0;

function inView(p: THREE.Vector3, margin = 0.15): boolean {
  projView.multiplyMatrices(player.camera.projectionMatrix, player.camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(projView);
  return frustum.containsPoint(p) || frustum.intersectsSphere(new THREE.Sphere(p, margin));
}

function updateUnseen(dt: number) {
  const mesh = room?.swaps.get('photo');
  if (!mesh || !player.enabled) return;
  mesh.getWorldPosition(photoPos);
  const visible = inView(photoPos);
  if (state.sawPhoto && !state.photoChanged) {
    unseenFor = visible ? 0 : unseenFor + dt;
    if (unseenFor > 1.2) {
      state.photoChanged = true;
      save(state);
      showPhoto();
    }
  } else if (state.photoChanged && !state.noticedPhoto) {
    // Noticed when the player looks straight at it from nearby for a moment.
    const near = photoPos.distanceTo(player.camera.position) < 3.2;
    const dir = photoPos.clone().sub(player.camera.position).normalize();
    const fwd = player.camera.getWorldDirection(new THREE.Vector3());
    watchingFor = visible && near && dir.dot(fwd) > 0.93 ? watchingFor + dt : 0;
    if (watchingFor > 0.6) noticePhoto();
  }
}

function noticePhoto() {
  if (state.noticedPhoto) return;
  state.noticedPhoto = true;
  save(state);
  caption(NOTICE_PHOTO);
  if (!$<HTMLDialogElement>('inspect').open) setTimeout(showEndOfSlice, 6000);
}

let endShown = false;
function showEndOfSlice() {
  if (endShown || $<HTMLDialogElement>('inspect').open) return;
  endShown = true;
  $('end-title').textContent = END_OF_SLICE.title;
  $('end-body').textContent = END_OF_SLICE.body;
  $('end').hidden = false;
}
$('end-restart').addEventListener('click', () => {
  $('end').hidden = true;
  endShown = false;
  $('restart').click();
});
$('end-close').addEventListener('click', () => ($('end').hidden = true));

// ------------------------------------------------------------------ captions, toasts, settings
let captionTimer = 0;
function caption(text: string, ms = 5000) {
  const el = $('caption');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(captionTimer);
  captionTimer = window.setTimeout(() => (el.hidden = true), ms);
}
let toastTimer = 0;
function toast(text: string, ms: number) {
  const el = $('toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (el.hidden = true), ms);
}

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
  const dt = Math.min(clock.getDelta(), 0.1);
  player.update(dt);
  player.camera.updateMatrixWorld();
  if (room && player.enabled) {
    target = pick(centre);
    const t = $('target');
    t.hidden = !target;
    if (target) t.textContent = LABELS[target] ?? target;
    $('crosshair').classList.toggle('on', !!target);
    updateUnseen(dt);
    saveTimer += dt;
    if (saveTimer > 2) {
      saveTimer = 0;
      state.pos = [player.x, player.z];
      state.yaw = player.yaw;
      save(state);
    }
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
    const m = room?.interactables.get(id) ?? room?.swaps.get(id);
    if (!m) return false;
    player.lookAt(new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()));
    return true;
  },
  place(x: number, z: number, yaw: number) { player.place(x, z, yaw); },
  turn(rad: number) { player.place(player.x, player.z, player.yaw + rad); },
  inspect,
};

fillOpening();
syncSettingsUI();
frame();
void boot();
