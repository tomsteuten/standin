import * as THREE from 'three';
import './style.css';
import {
  CANVAS_LABEL, END_OF_SLICE, FINDS, GOAL, HINTS, INSPECT, LABELS, NOTICE_PHOTO, OPENING, UI, VAL,
  type FindId, type InspectId, type ValAnswer,
} from './content';
import { Glints } from './glints';
import { Player } from './player';
import { startSound, setSound } from './sound';
import { clearSave, fresh, loadSettings, restore, save, saveSettings, type State } from './state';
import { loadRoom, type Room } from './world/loadRoom';

const BASE = import.meta.env.BASE_URL;
const REACH = 2.6; // metres: how close you must be to look at something closely
const REACH_FOR: Record<string, number> = { window: 4.4 }; // you can talk to Val from across the bench
const PICK_FAR = 9; // a tap on something further than its reach says "a bit closer"

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('scene');
const settings = loadSettings();
const touch = matchMedia('(pointer: coarse)').matches;
let state: State = restore();
let room: Room | null = null;
let glints: Glints | null = null;

document.body.classList.toggle('touch', touch);
document.body.classList.toggle('reduced', settings.reducedMotion);
canvas.setAttribute('aria-label', touch ? CANVAS_LABEL.touch : CANVAS_LABEL.desktop);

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
  if (w >= h) $('rotate-hint').hidden = true;
}
/** Once, on a portrait phone, after the controls hint: landscape is still the wider view. */
let rotateShown = false;
function rotateHint() {
  if (!touch || innerWidth >= innerHeight || rotateShown) return;
  rotateShown = true;
  $('rotate-hint').hidden = false;
  setTimeout(() => ($('rotate-hint').hidden = true), 4000);
}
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
  m.color.set(0xe2ddd3); // sit the print into the room's morning light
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
    glints = new Glints(scene, r.interactables, { window: 0, mug: 0.12 });
    player.colliders = r.colliders;
    if (state.started) player.place(state.pos[0], state.pos[1], state.yaw);
    else player.place(r.spawn.x, r.spawn.z, r.spawn.yaw);
    showPhoto();
    val.reset();
    syncGoal();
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
  toast(touch ? HINTS.touch : HINTS.desktop, 7000);
  setTimeout(rotateHint, 7400);
  canvas.focus();
}

$('begin').addEventListener('click', startGame);
$('restart').addEventListener('click', () => {
  clearSave();
  state = fresh();
  if (room) player.place(room.spawn.x, room.spawn.z, room.spawn.yaw);
  showPhoto();
  val.reset();
  playTime = 0;
  changedFor = 0;
  staredFor = 0;
  endShown = false;
  $('end').hidden = true;
  syncGoal();
  startGame();
});

// ------------------------------------------------------------------ targeting and inspecting
const ray = new THREE.Raycaster();
ray.far = PICK_FAR;
const centre = new THREE.Vector2(0, 0);
let target: string | null = null;
const tried = new Set<string>(); // looked at this session (for glints on things that aren't finds)

/** Can this thing be looked at closely right now? (The window only while Val is at the fence.) */
function active(id: string): boolean {
  if (id === 'window') return val.waiting;
  return true;
}

function pick(ndc: THREE.Vector2): { id: string; near: boolean } | null {
  if (!room) return null;
  ray.setFromCamera(ndc, player.camera);
  const meshes = [...room.interactables].filter(([id]) => active(id)).map(([, m]) => m);
  // Hit boxes are invisible; Raycaster ignores .visible, so this still works.
  const hit = ray.intersectObjects(meshes, false)[0];
  if (!hit) return null;
  for (const [id, m] of room.interactables) {
    if (m === hit.object) return { id, near: hit.distance <= (REACH_FOR[id] ?? REACH) };
  }
  return null;
}

/** Every tap gets an answer: a closer look, "a bit closer", or at least a ripple where you touched. */
function tapAt(x: number, y: number) {
  const hit = pick(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1));
  if (hit?.near) inspect(hit.id);
  else ripple(x, y, hit ? UI.closer : '');
}

function ripple(x: number, y: number, label: string) {
  const el = document.createElement('div');
  el.className = 'ripple';
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.setAttribute('aria-hidden', 'true');
  if (label) el.append(Object.assign(document.createElement('span'), { textContent: label }));
  $('hud').append(el);
  setTimeout(() => el.remove(), label ? 1400 : 700);
}

function isFind(id: string): id is FindId {
  return (FINDS as readonly string[]).includes(id);
}

function inspect(id: string) {
  if (id === 'window') { if (val.waiting) openTalk(); return; }
  let key = id as InspectId;
  if (id === 'photo') {
    if (state.photoChanged) { key = 'photo_changed'; state.noticedPhoto = true; } else state.sawPhoto = true;
  }
  if (id === 'card') state.readCard = true;
  tried.add(id);
  let newNote = '';
  if (isFind(id) && !state.finds.includes(id)) {
    state.finds.push(id);
    newNote = INSPECT[id].note ?? '';
    justFoundAll = state.finds.length === FINDS.length;
  }
  save(state);
  const c = INSPECT[key];
  if (!c) return;
  const lines = c.body.map((l) => Object.assign(document.createElement('p'), { textContent: l }));
  showDialog(key === 'card' ? 'card' : c.hand ? 'hand' : '', c.title, lines, c.image, c.alt, newNote);
  if (newNote) syncGoal(true);
}

function showDialog(kind: string, title: string, body: HTMLElement[], image?: string, alt?: string, note = '') {
  $('insp-title').textContent = title;
  const img = $<HTMLImageElement>('insp-img');
  img.hidden = !image;
  if (image) { img.src = BASE + image; img.alt = alt ?? ''; }
  $('insp-body').replaceChildren(...body);
  const n = $('insp-note');
  n.hidden = !note;
  n.textContent = note ? `${GOAL.noted}: ${note}` : '';
  const dlg = $<HTMLDialogElement>('inspect');
  dlg.className = kind;
  player.enabled = false;
  player.releaseInput();
  dlg.showModal();
  $('insp-close').focus();
}

let justFoundAll = false;
$('inspect').addEventListener('close', () => {
  player.enabled = true;
  calmFor = 0;
  if (justFoundAll) {
    justFoundAll = false;
    toast(GOAL.all, 4000);
  }
});
$('insp-close').addEventListener('click', () => $<HTMLDialogElement>('inspect').close());
$('target').addEventListener('click', () => target && inspect(target));
addEventListener('keydown', (e) => {
  if (!player.enabled) return;
  if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') {
    if (document.activeElement instanceof HTMLButtonElement) return; // let buttons be buttons
    e.preventDefault();
    if (target) inspect(target);
    else ripple(innerWidth / 2, innerHeight / 2, '');
  }
});

// ------------------------------------------------------------------ the goal: what you know about them
function syncGoal(pulse = false) {
  const b = $('goal');
  $('goal-count').textContent = `${state.finds.length}/${FINDS.length}`;
  b.setAttribute('aria-label', `${GOAL.title}: ${state.finds.length} of ${FINDS.length}`);
  b.classList.toggle('done', state.finds.length === FINDS.length);
  if (pulse && !settings.reducedMotion) {
    b.classList.remove('pulse');
    void b.offsetWidth;
    b.classList.add('pulse');
  }
}
$('goal-label').textContent = GOAL.label;
$('goal').addEventListener('click', () => {
  const notes = state.finds.map((f) => Object.assign(document.createElement('li'), { textContent: INSPECT[f].note ?? '' }));
  const body = notes.length
    ? [Object.assign(document.createElement('ul'), { className: 'notes' })]
    : [Object.assign(document.createElement('p'), { textContent: GOAL.empty })];
  if (notes.length) body[0].append(...notes);
  showDialog('notes', GOAL.title, body);
});

// ------------------------------------------------------------------ Val, over the side fence
// She arrives within the first minute (sooner once you've found something), calls through the
// open window until you come over, asks one thing, and leaves. A panel opens only when you go to her.
const HAT_STOP_X = -0.2; // framed in the window's left pane, clear of the centre bar
type ValStage = 'away' | 'arriving' | 'waiting' | 'talking' | 'leaving' | 'gone';
const val = {
  stage: 'away' as ValStage,
  t: 0, // seconds in this stage
  calls: 0,
  home: new THREE.Vector3(),
  get waiting() { return this.stage === 'waiting'; },
  get hat() { return room?.actors.get('val') ?? null; },
  reset() {
    const hat = this.hat;
    if (hat && !hat.userData.home) hat.userData.home = hat.position.clone();
    if (hat) this.home.copy(hat.userData.home);
    this.go(state.valAnswer ? 'gone' : 'away');
    this.calls = 0;
  },
  go(stage: ValStage) {
    this.stage = stage;
    this.t = 0;
    const hat = this.hat;
    if (hat) {
      hat.visible = stage !== 'away' && stage !== 'gone';
      if (stage === 'away') hat.position.copy(this.home);
    }
  },
  update(dt: number) {
    const hat = this.hat;
    if (!hat) return;
    this.t += dt;
    const walk = (dir: number) => {
      hat.position.x += dir * 0.95 * dt;
      hat.position.y = this.home.y + Math.abs(Math.sin(this.t * 5.5)) * 0.035;
    };
    switch (this.stage) {
      case 'away':
        // Within the first minute; sooner once you've started looking around.
        if (playTime > 40 || (playTime > 14 && (state.finds.length > 0 || state.readCard))) this.go('arriving');
        break;
      case 'arriving':
        walk(1);
        if (hat.position.x >= HAT_STOP_X) {
          hat.position.set(HAT_STOP_X, this.home.y, this.home.z);
          this.go('waiting');
          this.call();
        }
        break;
      case 'waiting':
        // A small idle sway, then another call if you haven't come over.
        hat.position.y = this.home.y + Math.sin(this.t * 1.3) * 0.008;
        if (this.calls < VAL.calls.length && this.t > 16 * this.calls) this.call();
        break;
      case 'leaving':
        walk(1);
        if (hat.position.x > 7) this.go('gone');
        break;
    }
  },
  call() {
    caption(`${VAL.name}: “${VAL.calls[this.calls]}”`, 4500);
    this.calls++;
  },
};

function talkLines(lines: readonly string[]) {
  $('talk-lines').replaceChildren(...lines.map((l) => Object.assign(document.createElement('p'), { textContent: l })));
}
function talkButtons(items: { text: string; on: () => void }[]) {
  $('talk-choices').replaceChildren(...items.map(({ text, on }) => {
    const b = Object.assign(document.createElement('button'), { textContent: text, className: 'choice' });
    b.addEventListener('click', on);
    return b;
  }));
  ($('talk-choices').firstElementChild as HTMLButtonElement | null)?.focus();
}

function openTalk() {
  val.go('talking');
  $('caption').hidden = true;
  $('talk-who').textContent = VAL.name;
  talkLines(VAL.greet);
  talkButtons(VAL.choices.map((c) => ({ text: c.text, on: () => answerVal(c.id) })));
  player.enabled = false;
  player.releaseInput();
  $<HTMLDialogElement>('talk').showModal();
  ($('talk-choices').firstElementChild as HTMLButtonElement | null)?.focus();
}

function answerVal(id: ValAnswer) {
  state.valAnswer = id;
  save(state);
  talkLines([...VAL.replies[id], VAL.leave]);
  talkButtons([{ text: VAL.bye, on: () => $<HTMLDialogElement>('talk').close() }]);
}

$('talk').addEventListener('close', () => {
  player.enabled = true;
  calmFor = 0;
  if (state.valAnswer) val.go('leaving');
  else { val.go('waiting'); val.t = 4; } // stepped away: she waits, and calls again in a while
});

// ------------------------------------------------------------------ the photo changes while you aren't looking
const frustum = new THREE.Frustum();
const projView = new THREE.Matrix4();
const photoPos = new THREE.Vector3();
const tmp = new THREE.Vector3();
let unseenFor = 0;
let changedFor = 0;
let staredFor = 0;
const STARE_FALLBACK = 7; // seconds of looking straight at the changed photo before the caption helps

function inView(p: THREE.Vector3, margin = 0.15): boolean {
  projView.multiplyMatrices(player.camera.projectionMatrix, player.camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(projView);
  return frustum.containsPoint(p) || frustum.intersectsSphere(new THREE.Sphere(p, margin));
}

function updateUnseen(dt: number) {
  const mesh = room?.swaps.get('photo');
  if (!mesh || !player.enabled) return;
  mesh.getWorldPosition(photoPos);
  const visible = inView(photoPos, 0.25);
  if (state.sawPhoto && !state.photoChanged) {
    unseenFor = visible ? 0 : unseenFor + dt;
    if (unseenFor > 1.2) {
      state.photoChanged = true;
      save(state);
      showPhoto();
    }
  } else if (state.photoChanged && !state.noticedPhoto) {
    changedFor += dt;
    // The player should catch it themselves (by looking closely). Only someone who has stood looking
    // straight at it for a while without seeing it gets the plain-words caption.
    const near = photoPos.distanceTo(player.camera.position) < 3.6;
    const dir = tmp.copy(photoPos).sub(player.camera.position).normalize();
    const fwd = player.camera.getWorldDirection(new THREE.Vector3());
    if (visible && near && dir.dot(fwd) > 0.9) staredFor += dt;
    if (staredFor > STARE_FALLBACK) {
      state.noticedPhoto = true;
      save(state);
      caption(NOTICE_PHOTO, 6000);
    }
  }
}

/** Should this thing glint? Things you haven't looked at yet; the photo again a while after it changes. */
function wantsGlint(id: string): boolean {
  if (!active(id)) return false;
  if (id === 'window') return true;
  if (id === 'photo') return !state.sawPhoto || (state.photoChanged && !state.noticedPhoto && changedFor > 20);
  if (id === 'card') return !state.readCard;
  if (isFind(id)) return !state.finds.includes(id);
  return !tried.has(id);
}

// ------------------------------------------------------------------ the end of this prototype, at a calm moment
let endShown = false;
let calmFor = 0;
function updateEnd(dt: number) {
  const ready = !!state.valAnswer && state.noticedPhoto && !endShown;
  const dialogOpen = $<HTMLDialogElement>('inspect').open || $<HTMLDialogElement>('talk').open;
  // Calm: nothing open, nothing under the crosshair, the caption gone. Never over something you're about to tap.
  calmFor = ready && !dialogOpen && !target && $('caption').hidden ? calmFor + dt : 0;
  if (calmFor > 3.5) {
    endShown = true;
    $('end-title').textContent = END_OF_SLICE.title;
    $('end-body').textContent = END_OF_SLICE.body;
    $('end').hidden = false;
    player.releaseInput();
  }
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
  document.body.classList.toggle('reduced', settings.reducedMotion);
  saveSettings(settings);
});
$('btn-settings').addEventListener('click', () => {
  const p = $('settings');
  p.hidden = !p.hidden;
  if (!p.hidden) player.releaseInput();
});
$('btn-level').addEventListener('click', () => player.levelView());
$('btn-level').setAttribute('aria-label', UI.level);
$('btn-level').title = UI.level;
$('set-motion-label').textContent = UI.motion;

// ------------------------------------------------------------------ loop
const clock = new THREE.Clock();
let saveTimer = 0;
let playTime = 0; // seconds of actual play (not counting the opening card or open panels)
function frame() {
  tick(Math.min(clock.getDelta(), 0.1));
  renderer.render(scene, player.camera);
  requestAnimationFrame(frame);
}

/** Everything but drawing: one step of the game. */
function tick(dt: number) {
  player.update(dt);
  player.camera.updateMatrixWorld();
  if (room && !$('hud').hidden) {
    if (player.enabled) playTime += dt;
    val.update(dt);
  }
  if (room && player.enabled) {
    const hit = pick(centre);
    target = hit?.near ? hit.id : null;
    const t = $('target');
    t.hidden = !target;
    if (target) t.textContent = LABELS[target] ?? target;
    $('crosshair').classList.toggle('on', !!target);
    updateUnseen(dt);
    updateEnd(dt);
    saveTimer += dt;
    if (saveTimer > 2) {
      saveTimer = 0;
      state.pos = [player.x, player.z];
      state.yaw = player.yaw;
      save(state);
    }
  }
  glints?.update(dt, player.camera, wantsGlint, (p) => inView(p, 0.02), settings.reducedMotion);
}

// ------------------------------------------------------------------ test hooks (no effect on play)
declare global {
  interface Window { __standin: unknown }
}
window.__standin = {
  get state() { return state; },
  get player() { return { x: player.x, z: player.z, yaw: player.yaw, pitch: player.pitch, enabled: player.enabled }; },
  get target() { return target; },
  get val() { return val.stage; },
  get glints() { return glints?.showing ?? []; },
  get playTime() { return playTime; },
  set playTime(s: number) { playTime = s; },
  /** Skip Val's walk along the fence. */
  valArrives() { if (val.stage === 'away' || val.stage === 'arriving') { const h = val.hat; if (h) h.position.x = HAT_STOP_X - 0.01; val.go('arriving'); } },
  /** Where a thing is on screen, in CSS pixels (null if behind you). */
  screenPos(id: string) {
    const m = room?.interactables.get(id);
    if (!m) return null;
    const p = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()).project(player.camera);
    if (p.z > 1) return null;
    return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight };
  },
  lookAtThing(id: string) {
    const m = room?.interactables.get(id) ?? room?.swaps.get(id) ?? room?.actors.get(id);
    if (!m) return false;
    player.lookAt(new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()));
    return true;
  },
  place(x: number, z: number, yaw: number) { player.place(x, z, yaw); },
  turn(rad: number) { player.place(player.x, player.z, player.yaw + rad); },
  inspect,
  /** Run the game forward in fixed steps, without waiting for frames (slow CI renders a few fps). */
  step(seconds: number) { for (let t = 0; t < seconds; t += 0.05) tick(0.05); },
};

fillOpening();
syncSettingsUI();
frame();
void boot();
