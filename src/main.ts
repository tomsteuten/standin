import * as THREE from 'three';
import './style.css';
import { CANVAS_LABEL, CARDS, FINDS, GO_TO, GOAL, HINTS, OPENING, PLACES, UI } from './content';
import { Glints } from './glints';
import { Nav, type Area } from './nav';
import { EXITS, roomAt, SPOTS, spot, throughDoorway, type Exit, type RoomId, type Spot } from './places';
import { Player, type View } from './player';
import { startSound, setSound, ring as ringPhone } from './sound';
import { atBeat, clearSave, fresh, loadSettings, restore, save, saveSettings, type State } from './state';
import { Story } from './story';
import * as ui from './ui';
import { loadRoom } from './world/loadRoom';
import { World } from './world/world';

declare const __BUILD__: string;
const BASE = import.meta.env.BASE_URL;
const REACH = 2.6; // metres: how close you must be to look at something closely
const REACH_FOR: Record<string, number> = { window: 4.4, val: 4.4 }; // you can talk to Val from across the bench
const PICK_FAR = 20; // taps on things further than their reach walk you over (or, without tap to walk, say "a bit closer")
const STANDOFF = 1.0; // metres: where tap to walk stops, short of the thing you tapped
/** The walkable areas (three.js x, z): No. 17 and its yards, and your own front gate far off to the east. */
const AREAS: Area[] = [
  { x0: -8.2, z0: -5.6, x1: 8.6, z1: 10.6 },
  { x0: 191.5, z0: -3.6, x1: 208.5, z1: 7.6 },
];

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('scene');
const settings = loadSettings();
const touch = matchMedia('(pointer: coarse)').matches;

// Playtest switch: ?beat=N opens the day at the start of beat N (1-4), as if the earlier beats went as expected.
const beatParam = Number(new URLSearchParams(location.search).get('beat'));
let state: State = beatParam >= 1 && beatParam <= 4 ? atBeat(beatParam) : restore();
let kitchenReady = false;
let houseReady = false;

document.body.classList.toggle('touch', touch);
document.body.classList.toggle('reduced', settings.reducedMotion);
function syncWalkMode() {
  document.body.classList.toggle('stick', settings.walk === 'stick');
  canvas.setAttribute('aria-label', !touch ? CANVAS_LABEL.desktop : settings.walk === 'stick' ? CANVAS_LABEL.stick : CANVAS_LABEL.touch);
}
syncWalkMode();

// ------------------------------------------------------------------ renderer
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping; // the bake is already tone-mapped
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xd7e6f1);
const world = new World(scene);
const glints = new Glints(scene);

const player = new Player(canvas, {
  reducedMotion: () => settings.reducedMotion,
  walkMode: () => settings.walk,
  onTap: (x, y, byTouch) => tapAt(x, y, byTouch),
});
ui.bindPlayer(
  () => { player.enabled = false; player.releaseInput(); },
  () => { if (!ui.busy()) player.enabled = true; },
);
const nav = new Nav();
let navFor: THREE.Box3[] | null = null; // the colliders the walk grid was built from
/** Where you're walking to: a soft ring on the floor. */
const ring = new THREE.Mesh(
  new THREE.RingGeometry(0.15, 0.20, 40).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0xfffbef, transparent: true, opacity: 0.85, depthWrite: false }),
);
// The dark rim stays legible on sunlit boards. Both bands sit on the reachable floor cell.
ring.add(new THREE.Mesh(
  new THREE.RingGeometry(0.20, 0.225, 40).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x513b2e, depthWrite: false }),
));
ring.renderOrder = 5;
ring.visible = false;
scene.add(ring);
/** The other places to stand in this room: small soft circles on the floor (phone, tapping). */
const discGeo = new THREE.RingGeometry(0.1, 0.16, 32).rotateX(-Math.PI / 2);
const discMat = new THREE.MeshBasicMaterial({ color: 0xfffbef, transparent: true, opacity: 0.55, depthWrite: false });
const discRimGeo = new THREE.RingGeometry(0.16, 0.18, 32).rotateX(-Math.PI / 2);
const discRimMat = new THREE.MeshBasicMaterial({ color: 0x513b2e, transparent: true, opacity: 0.45, depthWrite: false });
const discs = SPOTS.map((sp) => {
  const m = new THREE.Mesh(discGeo, discMat);
  m.add(new THREE.Mesh(discRimGeo, discRimMat));
  m.position.set(sp.x, 0.012, sp.z);
  m.renderOrder = 4;
  m.visible = false;
  scene.add(m);
  return m;
});
/** Visible surfaces a tap can land on (not the invisible hit boxes). */
const surfaces: THREE.Object3D[] = [];

const photoTex: { stayed: THREE.Texture | null; left: THREE.Texture | null } = { stayed: null, left: null };
let target: string | null = null;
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
  target: () => target,
  onFind: () => syncGoal(true),
});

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

/** Floors, walls and furniture: not hit boxes, and not doors or people (a tap past an open door means the room beyond). */
function addSurfaces(root: THREE.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !o.visible) return;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (/^(INT|DOOR|ACTOR)_/.test(p.name)) return;
    surfaces.push(o);
  });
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
    addSurfaces(kitchen.root);
    glints.add(kitchen.interactables, { window: 0, mug: 0.12 });
    kitchenReady = true;
    if (state.beat === 1 && !state.started) placeFromState();
    story.apply();
    syncGoal();
    updateBegin();

    const house = await loadRoom(BASE + 'models/house.glb');
    world.add(house);
    addSurfaces(house.root);
    glints.add(house.interactables, {}, ['val', 'dad']);
    houseReady = true;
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
  $('op-build').textContent = __BUILD__;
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
  ui.toast(!touch ? HINTS.desktop : settings.walk === 'stick' ? HINTS.stick : HINTS.touch, 7000);
  setTimeout(rotateHint, 7400);
  syncGoal();
  canvas.focus();
  void story.start();
}

function restart() {
  clearSave();
  ringPhone(false);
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
ray.far = PICK_FAR;
const centre = new THREE.Vector2(0, 0);

function pick(ndc: THREE.Vector2): { id: string; near: boolean } | null {
  ray.setFromCamera(ndc, player.camera);
  const candidates = [...world.interactables].filter(([id]) => story.available(id));
  // Hit boxes are invisible; Raycaster ignores .visible, so this still works.
  const hit = ray.intersectObjects(candidates.map(([, m]) => m), false)[0];
  if (!hit) return null;
  // Walls, furniture and closed doors in front of it hide it.
  if (world.wallDistance(ray.ray.origin, ray.ray.direction, hit.distance) < hit.distance - 0.15) return null;
  const id = candidates.find(([, m]) => m === hit.object)?.[0];
  return id ? { id, near: hit.distance <= (REACH_FOR[id] ?? REACH) } : null;
}

/**
 * Every tap gets an answer where you tapped. Only a clear choice moves you: something that glints (you go
 * to it), a place to stand in this room, or a doorway (its name, or the room you can see through it).
 * Windows, walls, furniture and anything beyond a window answer in place.
 */
function tapAt(x: number, y: number, byTouch: boolean) {
  if (ui.busy()) return;
  const ndc = new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  const hit = pick(ndc);
  if (hit?.near) { player.stopRoute(); void story.interact(hit.id); return; }
  if (!byTouch || settings.walk !== 'tap') { ripple(x, y, hit ? UI.closer : ''); return; }
  if (hit) {
    // Its name shows where you tapped, and the ring where you'll stand, before the camera moves.
    if (walkToThing(hit.id)) ripple(x, y, story.label(hit.id));
    else ripple(x, y, UI.closer);
    return;
  }
  ripple(x, y, '');
  tapPlace(ndc);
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

$('target').addEventListener('click', () => target && void story.interact(target));
addEventListener('keydown', (e) => {
  if (!player.enabled || ui.busy()) return;
  if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') {
    if (document.activeElement instanceof HTMLButtonElement || document.activeElement instanceof HTMLInputElement) return; // let controls be controls
    e.preventDefault();
    if (target) void story.interact(target);
    else ripple(innerWidth / 2, innerHeight / 2, '');
  }
});

// ------------------------------------------------------------------ tap to walk
function updateNav() {
  if (navFor === world.colliders) return;
  navFor = world.colliders;
  player.colliders = world.colliders;
  nav.build(world.colliders, AREAS);
}

function centreOf(id: string): THREE.Vector3 | null {
  const m = world.interactables.get(id);
  return m ? new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()) : null;
}

/** Walk within reach of the selected thing and open it, even if you looked around on the way. */
function walkToThing(id: string): boolean {
  const c = centreOf(id);
  const flood = nav.flood(player.x, player.z);
  if (!c || !flood) return false;
  const reach = REACH_FOR[id] ?? REACH;
  const sees = (x: number, z: number) => !world.blocked(new THREE.Vector3(x, 1.6, z), c);
  // The nearest place (by walking) about a step short of it, where you can see it; failing that, anywhere in reach.
  let k = flood.best(c.x, c.z, Math.min(STANDOFF + (reach > REACH ? 0.6 : 0), reach - 0.3), sees);
  if (k < 0) k = flood.best(c.x, c.z, reach - 0.2, sees);
  if (k < 0) return false;
  const path = flood.path(k);
  const end = path[path.length - 1] ?? new THREE.Vector2(player.x, player.z);
  player.follow(path, () => {
    arrived();
    // The story or a door may have changed during the walk.
    const eye = new THREE.Vector3(player.x, 1.6, player.z);
    if (story.available(id) && eye.distanceTo(c) <= reach + 0.2 && !world.blocked(eye, c)) void story.interact(id);
  }, Player.viewTowards(end.x, end.y, c));
  return true;
}

/** The room you're standing in, and the open doorways out of it. */
const hereRoom = (): RoomId | null => roomAt(player.x, player.z);
const exitOpen = (e: Exit) => (e.doors ?? []).every((d) => world.doorOpen(d));
const exitsHere = () => {
  const r = hereRoom();
  return EXITS.filter((e) => e.from === r && exitOpen(e));
};
const spotView = (sp: Spot): View => Player.viewTowards(sp.x, sp.z, { x: sp.look[0], y: sp.look[1], z: sp.look[2] });

/** Go to a standing point, arriving at its view (unless you look about on the way). */
function goToSpot(sp: Spot): boolean {
  const flood = nav.flood(player.x, player.z);
  if (!flood) return false;
  const k = flood.nearest(sp.x, sp.z, 0.6);
  if (k < 0) return false;
  player.follow(flood.path(k), arrived, spotView(sp));
  return true;
}

let going: Exit | null = null; // the doorway you chose, while you go through it
function goThrough(e: Exit) {
  if (goToSpot(spot(e.arrive))) going = e;
}

/** A tap on no thing: through an open doorway, onto a place to stand in this room, or nowhere (in place). */
const floorRay = new THREE.Raycaster();
function tapPlace(ndc: THREE.Vector2) {
  floorRay.setFromCamera(ndc, player.camera);
  floorRay.far = 40;
  const hit = floorRay.intersectObjects(surfaces, false).find((h) => isShown(h.object));
  const { origin, direction } = floorRay.ray;
  // Through an open doorway out of this room (not a window): go through it.
  for (const e of exitsHere()) {
    const t = throughDoorway(e, origin, direction);
    if (t !== null && (!hit || t < hit.distance + 0.05)) { goThrough(e); return; }
  }
  if (!hit) return;
  const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
  const room = hereRoom();
  if (n.y < 0.7 || hit.point.y > 0.2 || roomAt(hit.point.x, hit.point.z) !== room) return;
  // The floor of this room: the place to stand nearest the tap, if there's one close by.
  let best: Spot | null = null;
  let bestD = 1.6;
  for (const sp of SPOTS) {
    const d = Math.hypot(sp.x - hit.point.x, sp.z - hit.point.z);
    if (sp.room === room && d < bestD) { best = sp; bestD = d; }
  }
  if (best && Math.hypot(best.x - player.x, best.z - player.z) > 0.3) goToSpot(best);
}

// The names on doorways: a button for each way out, shown over the doorway while you can see it.
const exitButtons = EXITS.map((e) => {
  const b = document.createElement('button');
  b.className = 'exit';
  b.textContent = PLACES[e.to as keyof typeof PLACES];
  b.setAttribute('aria-label', `${GO_TO} ${b.textContent.toLowerCase()}`);
  b.hidden = true;
  b.addEventListener('click', () => {
    if (ui.busy() || !player.enabled) return;
    goThrough(e);
    canvas.focus();
  });
  $('exits').append(b);
  return b;
});
const exitAt = new THREE.Vector3();
const eyeAt = new THREE.Vector3();
function updateExits() {
  const show = player.enabled && !ui.busy() && !$('hud').hidden;
  const here = hereRoom();
  if (going && !player.onRoute) going = null;
  eyeAt.set(player.x, 1.6, player.z);
  EXITS.forEach((e, i) => {
    const b = exitButtons[i];
    let on = show && e.from === here && exitOpen(e);
    if (on) {
      exitAt.set(e.x, 1.4, e.z);
      const p = exitAt.clone().project(player.camera);
      const x = (p.x + 1) / 2 * innerWidth;
      // Up close the doorway's middle can be below the screen: keep the name on screen while the doorway is.
      const y = THREE.MathUtils.clamp((1 - p.y) / 2 * innerHeight, 80, innerHeight - 80);
      on = p.z < 1 && x > 30 && x < innerWidth - 30 && Math.abs(p.y) < 1.4 && !world.blocked(eyeAt, exitAt);
      if (on) b.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    }
    b.hidden = !on;
    b.classList.toggle('going', going === e);
  });
  const discsOn = touch && settings.walk === 'tap' && player.enabled && !$('hud').hidden;
  SPOTS.forEach((sp, i) => {
    discs[i].visible = discsOn && sp.room === here && Math.hypot(sp.x - player.x, sp.z - player.z) > 0.6
      && !(player.routeEnd && Math.hypot(sp.x - player.routeEnd.x, sp.z - player.routeEnd.y) < 0.6);
  });
}

/** Is this object (and everything above it) shown? (Val's hat is hidden when she's not there.) */
function isShown(o: THREE.Object3D): boolean {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}

/** A very short buzz on arrival (Android), unless motion is reduced. */
function arrived() {
  if (touch && !settings.reducedMotion) navigator.vibrate?.(12);
}

function updateRing() {
  const end = player.routeEnd;
  ring.visible = !!end;
  if (!end) return;
  ring.position.set(end.x, 0.015, end.y);
}

// ------------------------------------------------------------------ the goal: what you know about them (the morning)
function syncGoal(pulse = false) {
  const b = $('goal');
  b.hidden = state.beat !== 1;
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
  if (ui.busy()) return;
  const notes = state.finds.map((f) => Object.assign(document.createElement('li'), { textContent: CARDS[f].note ?? '' }));
  const list = Object.assign(document.createElement('ul'), { className: 'notes' });
  list.append(...notes);
  const nodes = notes.length ? [list] : [Object.assign(document.createElement('p'), { textContent: GOAL.empty })];
  void ui.inspect({ title: GOAL.title, body: [] }, BASE, { nodes });
});

// ------------------------------------------------------------------ settings
function syncSettingsUI() {
  const s = $<HTMLButtonElement>('btn-sound');
  s.setAttribute('aria-pressed', String(settings.sound));
  s.textContent = settings.sound ? '\u{1F50A}' : '\u{1F507}';
  s.setAttribute('aria-label', `${UI.sound}: ${settings.sound ? 'on' : 'off'}`);
  $<HTMLInputElement>('set-motion').checked = settings.reducedMotion;
  $<HTMLInputElement>(settings.walk === 'stick' ? 'set-walk-stick' : 'set-walk-tap').checked = true;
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
$('set-walk-legend').textContent = UI.walkBy;
$('set-walk-tap-label').textContent = UI.walkTap;
$('set-walk-stick-label').textContent = UI.walkStick;
$('set-walk').hidden = !touch;
for (const id of ['set-walk-tap', 'set-walk-stick']) {
  $(id).addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (!t.checked) return;
    settings.walk = t.value === 'stick' ? 'stick' : 'tap';
    player.releaseInput();
    saveSettings(settings);
    syncWalkMode();
    ui.toast(settings.walk === 'stick' ? HINTS.stick : HINTS.touch, 5000);
  });
}

// ------------------------------------------------------------------ loop
const clock = new THREE.Clock();
let saveTimer = 0;
function frame() {
  const real = clock.getDelta();
  // Movement takes small steps (no walking through walls after a stall). The story keeps real time,
  // even on a slow phone, so Val and the phone arrive when the words say; a long stall still counts as 1 s.
  tick(Math.min(real, 0.1), Math.min(real, 1));
  renderer.render(scene, player.camera);
  requestAnimationFrame(frame);
}

/** Everything but drawing: one step of the game. */
function tick(dt: number, storyDt = dt) {
  updateNav();
  player.update(dt);
  player.camera.updateMatrixWorld();
  world.update(dt, settings.reducedMotion);
  if (kitchenReady && !$('hud').hidden) {
    story.tick(storyDt);
    if (player.enabled) {
      const hit = pick(centre);
      target = hit?.near ? hit.id : null;
      const t = $('target');
      t.hidden = !target;
      if (target) t.textContent = story.label(target);
      $('crosshair').classList.toggle('on', !!target);
      saveTimer += storyDt;
      if (saveTimer > 2) {
        saveTimer = 0;
        state.pos = [player.x, player.z];
        state.yaw = player.yaw;
        save(state);
      }
    } else {
      target = null;
      $('target').hidden = true;
      $('crosshair').classList.remove('on');
    }
    if ($('goal').hidden !== (state.beat !== 1)) syncGoal();
  }
  updateRing();
  updateExits();
  glints.update(dt, player.camera, (id) => player.enabled && story.wantsGlint(id), (p) => story.visible(p, 0.02), settings.reducedMotion);
}

// ------------------------------------------------------------------ test hooks (no effect on play)
declare global {
  interface Window { __standin: unknown }
}
window.__standin = {
  get state() { return state; },
  get player() { return { x: player.x, z: player.z, yaw: player.yaw, pitch: player.pitch, enabled: player.enabled, onRoute: player.onRoute, steering: player.steering }; },
  get room() { return hereRoom(); },
  /** The doorway names showing now (by the room they lead to). */
  get exits() { return EXITS.filter((_, i) => !exitButtons[i].hidden).map((e) => e.to); },
  /** A standing point's position and the view it's framed on. */
  spot(id: string) { const sp = spot(id); return { x: sp.x, z: sp.z, ...spotView(sp) }; },
  get settings() { return settings; },
  get ring() { return ring.visible; },
  get target() { return target; },
  get val() { return story.valStage; },
  get glints() { return glints.showing; },
  get playTime() { return story.playTime; },
  set playTime(s: number) { story.playTime = s; },
  /** Skip Val's walk along the fence. */
  valArrives() { story.valArrives(); },
  /** Where a thing is on screen, in CSS pixels (null if behind you). */
  screenPos(id: string) {
    const c = centreOf(id);
    if (!c) return null;
    const p = c.project(player.camera);
    if (p.z > 1) return null;
    return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight };
  },
  /** Where a point on the floor is on screen, in CSS pixels (null if behind you). */
  floorScreenPos(x: number, z: number) {
    const p = new THREE.Vector3(x, 0, z).project(player.camera);
    if (p.z > 1) return null;
    return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight };
  },
  walkable(x: number, z: number) { updateNav(); return nav.walkable(x, z); },
  lookAtThing(id: string) {
    const m = world.interactables.get(id) ?? world.swaps.get(id);
    if (!m) return false;
    player.lookAt(new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()));
    return true;
  },
  place(x: number, z: number, yaw: number) { player.place(x, z, yaw); },
  turn(rad: number) { player.place(player.x, player.z, player.yaw + rad); },
  inspect(id: string) { void story.interact(id); },
  doorOpen: (id: string) => world.doorOpen(id),
  /** Run the game forward in fixed steps, without waiting for frames (slow CI renders a few fps). */
  step(seconds: number) { for (let t = 0; t < seconds; t += 0.05) tick(0.05); },
};

fillOpening();
syncSettingsUI();
frame();
void boot();
