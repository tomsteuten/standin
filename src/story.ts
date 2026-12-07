// The day: what each thing does when you look at it, what sets each beat going, the unseen changes,
// and the endings. Wording comes from content.ts; the order of events is docs/design.md "The script".
import * as THREE from 'three';
import {
  ACTIONS, BEATS, CAPTIONS, CARDS, DINNER, ENDINGS, LABELS, LABELS_WHEN, NOTE, NOTICES, TALKS,
  type Card, type ChangeId, type Panel, type ThingId,
} from './content';
import type { Player } from './player';
import { knock, ring } from './sound';
import { CHANGE_IDS, type Beat, type State } from './state';
import * as ui from './ui';
import type { Light, World } from './world/world';

export interface StoryContext {
  state: () => State;
  save: () => void;
  world: World;
  player: Player;
  base: string;
  houseReady: () => boolean;
  reducedMotion: () => boolean;
  photoTex: { stayed: THREE.Texture | null; left: THREE.Texture | null };
  restart: () => void;
}

/** Where each beat starts when time jumps (three.js: x east, z south; yaw 0 = north, -pi/2 = east). */
const BEAT_START: Record<number, [number, number, number] | 'main'> = {
  2: [-1.5, -3.1, -Math.PI / 2], // the back step
  3: [-5.6, 3.0, -Math.PI / 2], // in front of the couch, facing the hall
  4: 'main', // the kitchen
};
/** Dad moves from the flyscreen to the verandah step (offsets from where Blender put him). */
const DAD_ON_STEP: [number, number, number] = [-1.74, 0.9, -0.45];

/** When each change may happen (it also has to have been looked at once, and be out of sight). */
const CHANGE_GATE: Record<ChangeId, (s: State) => boolean> = {
  photo: (s) => s.flags.readCard,
  mug: (s) => s.noticed.photo,
  list: (s) => s.beat >= 2,
  radio: (s) => s.beat >= 2,
  lamp: (s) => s.beat >= 3,
  loungephoto: (s) => s.beat >= 3,
};
const UNSEEN_SECONDS = 1.2; // out of sight this long, and it changes
const LOOK_SECONDS = 0.6; // looked at directly this long counts as seeing it
const TELL_SECONDS = 3; // still looking at a changed thing after this long: say it in words (the fallback)
const LOOK_DISTANCE = 4.5;
const LOOK_DOT = 0.94;

export class Story {
  private busy = false;
  private t = { sinceCard: 0, sinceNotice: 0, valWait: 0, beat: 0, ringCaption: 0, afterCall: 0, wander: 0 };
  private said = { valWaiting: false, sitHint: false, hallDoor: false, hallPending: false };
  private unseen = {} as Record<ChangeId, number>;
  private watch = {} as Record<ChangeId, number>;
  /** Changes seen but not yet put into words: the caption waits, so the player can catch it first. */
  private untold = new Map<ChangeId, number>();
  private centres = new Map<string, THREE.Vector3>();
  private frustum = new THREE.Frustum();
  private projView = new THREE.Matrix4();
  private loungeTex: [THREE.Texture, THREE.Texture] | null = null;

  constructor(private c: StoryContext) {
    this.resetTimers();
  }

  private get s() { return this.c.state(); }
  private save() { this.c.save(); }

  resetTimers(): void {
    this.t = { sinceCard: 0, sinceNotice: 0, valWait: 0, beat: 0, ringCaption: 0, afterCall: 0, wander: 0 };
    this.said = { valWaiting: false, sitHint: false, hallDoor: false, hallPending: false };
    for (const id of CHANGE_IDS) { this.unseen[id] = 0; this.watch[id] = 0; }
    this.untold.clear();
  }

  // ------------------------------------------------------------------ the world follows the state
  light(): Light {
    const s = this.s;
    if (s.beat === 5) return s.ending === 'home' && s.endStep >= 1 ? 'own' : 'night';
    return (['morning', 'morning', 'midday', 'evening', 'night'] as const)[s.beat];
  }

  /** Make the house match the save (after loading, a reload, or a restart). */
  apply(): void {
    const s = this.s;
    const w = this.c.world;
    w.setLight(this.light());
    if (this.c.houseReady()) {
      w.setDoor('hall', s.flags.readCard, true);
      w.setDoor('front', s.beat === 3 && s.flags.frontOpen && !s.flags.verandahDone, true);
      w.setDoor('fly', s.beat === 3 && s.flags.dadOnStep && !s.flags.verandahDone, true);
      w.setActor('val', this.valHere());
      const dad = s.beat === 3 && s.flags.knocked && !s.flags.verandahDone;
      const [dx, dz, dy] = s.flags.dadOnStep ? DAD_ON_STEP : [0, 0, 0];
      w.setActor('dad', dad, dx, dz, dy);
      w.setLamp('bedroom', s.changed.lamp);
      w.setProp('letter', ['sealed', 'read', 'kept'].includes(s.letter));
      w.setProp('leaves', !s.gutter);
      this.showLoungePhoto();
    }
    this.showPhoto();
  }

  private valHere() {
    const s = this.s;
    return s.beat === 1 && s.flags.valCalled && !s.flags.valTalked;
  }

  private showPhoto() {
    const mesh = this.c.world.swaps.get('photo');
    const t = this.s.changed.photo ? this.c.photoTex.left : this.c.photoTex.stayed;
    if (!mesh || !t) return;
    const m = mesh.material as THREE.MeshBasicMaterial;
    m.map = t;
    m.color.set(0xd9d4ca); // sit the print into the room's light
    m.needsUpdate = true;
  }

  private showLoungePhoto() {
    const mesh = this.c.world.swaps.get('loungephoto');
    if (!mesh) return;
    this.loungeTex ??= [drawLoungePhoto(false), drawLoungePhoto(true)];
    const m = mesh.material as THREE.MeshBasicMaterial;
    m.map = this.loungeTex[this.s.changed.loungephoto ? 1 : 0];
    m.color.set(0xd9d4ca);
    m.needsUpdate = true;
  }

  // ------------------------------------------------------------------ what can be looked at, and what it's called
  available(id: string): boolean {
    const s = this.s;
    if (s.beat === 5) return id === 'owndoor' && s.ending === 'home' && s.endStep === 1;
    switch (id as ThingId) {
      case 'door': return !this.c.world.doorOpen('hall');
      case 'val': return this.valHere();
      case 'dad': return s.beat === 3 && s.flags.dadOnStep && !s.flags.verandahDone;
      case 'frontdoor': return !(s.beat === 3 && s.flags.frontOpen);
      case 'letter': return ['sealed', 'read', 'kept'].includes(s.letter);
      case 'owndoor': return false;
      default: return true;
    }
  }

  label(id: string): string {
    const s = this.s;
    if (id === 'phone' && s.flags.phoneRinging) return LABELS_WHEN.phoneRinging;
    if (id === 'frontdoor' && s.beat === 3 && s.flags.knocked && !s.flags.frontOpen) return LABELS_WHEN.doorKnock;
    return LABELS[id as ThingId] ?? id;
  }

  // ------------------------------------------------------------------ looking closely and doing things
  async interact(id: string): Promise<void> {
    if (this.busy || ui.busy() || !this.available(id)) return;
    this.busy = true;
    try {
      await this.doInteract(id as ThingId);
    } finally {
      this.busy = false;
    }
  }

  private show(key: string, opts: { isCard?: boolean; actions?: ui.Action[] } = {}) {
    return ui.inspect(CARDS[key], this.c.base, opts);
  }

  private async doInteract(id: ThingId): Promise<void> {
    const s = this.s;
    const w = this.c.world;
    switch (id) {
      case 'card':
        await this.show('card', { isCard: true });
        if (!s.flags.readCard) {
          s.flags.readCard = true;
          this.save();
          this.openHall();
        }
        return;
      case 'photo': case 'mug': case 'list': case 'radio': case 'lamp': case 'loungephoto':
        if (s.changed[id]) {
          this.notice(id, false); // the closer look says it
          await this.show(`${id}_changed`);
        } else {
          s.seen[id] = true;
          this.save();
          await this.show(id);
        }
        return;
      case 'plates':
        if (s.flags.platesOut) return this.show('plates_done');
        if (s.flags.dadCalled && s.beat <= 3 && !s.flags.verandahDone) {
          return this.show('plates', { actions: [this.act(ACTIONS.plates, 'plates_done', () => (s.flags.platesOut = true))] });
        }
        return this.show('plates');
      case 'phone':
        if (s.flags.phoneRinging) return this.answerPhone();
        return this.show('phone');
      case 'letter': {
        if (s.letter === 'read') return this.show('letter_read');
        const acts: ui.Action[] = [];
        if (s.letter === 'sealed' && s.beat <= 3 && !s.flags.verandahDone) {
          acts.push(this.act(ACTIONS.letterTake, 'letter_taken', () => { s.letter = 'taken'; w.setProp('letter', false); }));
        }
        acts.push(this.act(ACTIONS.letterOpen, 'letter_read', () => (s.letter = 'read')));
        return this.show('letter', { actions: acts });
      }
      case 'frontdoor':
        if (s.beat === 3 && s.flags.knocked && !s.flags.frontOpen) return this.answerDoor();
        return this.show(s.beat >= 4 ? 'frontdoor_night' : 'frontdoor');
      case 'couch': {
        if (!(s.beat === 2 && s.flags.dadCalled)) return this.show('couch');
        let sit = false;
        await this.show('couch', { actions: [{ label: ACTIONS.couch, run: () => { sit = true; } }] });
        if (sit) await this.goBeat(3, true);
        return;
      }
      case 'gutter':
        if (s.gutter) return this.show('gutter_done');
        return this.show('gutter', { actions: [this.act(ACTIONS.gutter, 'gutter_done', () => { s.gutter = true; w.setProp('leaves', false); })] });
      case 'tomatoes':
        if (s.tomatoes) return this.show('tomatoes_done');
        return this.show('tomatoes', { actions: [this.act(ACTIONS.tomatoes, 'tomatoes_done', () => (s.tomatoes = true))] });
      case 'val': {
        const [a] = await ui.talk(TALKS.val);
        s.answers.val = a;
        s.flags.valTalked = true;
        this.save();
        w.setActor('val', false);
        return this.goBeat(2, false);
      }
      case 'dad':
        return this.sitWithDad();
      case 'owndoor':
        s.endStep = 2;
        this.save();
        return this.finalCard();
      case 'door': case 'calendar': case 'gate':
        return this.show(id);
    }
  }

  /** A button on a card that does a job, then shows what happened. */
  private act(label: string, after: string, run: () => void): ui.Action {
    return { label, run: (): Card => { run(); this.save(); return CARDS[after]; } };
  }

  private openHall() {
    if (!this.c.houseReady()) {
      this.said.hallPending = true; // houseLoaded() opens it, and says so
      return;
    }
    this.c.world.setDoor('hall', true, this.c.reducedMotion());
    if (!this.said.hallDoor) {
      this.said.hallDoor = true;
      ui.caption(CAPTIONS.hallDoorOpens);
    }
  }

  /** Called when the rest of the house has loaded. */
  houseLoaded(): void {
    this.apply();
    if (this.said.hallPending && !this.said.hallDoor) {
      this.said.hallDoor = true;
      ui.caption(CAPTIONS.hallDoorOpens);
    }
  }

  private async answerPhone() {
    const s = this.s;
    s.flags.phoneRinging = false;
    ring(false);
    this.save();
    if (s.beat === 2) {
      const [a] = await ui.talk(TALKS.dadCall);
      s.answers.dad = a;
      s.flags.dadCalled = true;
      this.save();
      this.t.afterCall = 0;
      ui.caption(CAPTIONS.dadComing);
    } else if (s.beat === 4) {
      const [day, stay] = await ui.talk(TALKS.traveller);
      s.answers.day = day;
      s.answers.stay = stay;
      s.ending = stay === 1 ? 'stay' : 'home';
      s.beat = 5;
      s.endStep = 0;
      this.save();
      await this.runEnding();
    }
  }

  private async answerDoor() {
    const s = this.s;
    const w = this.c.world;
    s.flags.frontOpen = true;
    this.save();
    w.setDoor('front', true, this.c.reducedMotion());
    const [a] = await ui.talk(TALKS.flyscreen);
    s.answers.flyscreen = a;
    s.flags.dadOnStep = true;
    this.save();
    w.setDoor('fly', true, this.c.reducedMotion());
    const [dx, dz, dy] = DAD_ON_STEP;
    w.setActor('dad', true, dx, dz, dy);
    ui.caption(CAPTIONS.dadOnStep);
  }

  private async sitWithDad() {
    const s = this.s;
    const w = this.c.world;
    const [a] = await ui.talk(TALKS.verandah);
    s.answers.verandah = a;
    this.save();
    if (s.letter === 'taken') {
      const [g] = await ui.talk(TALKS.letter);
      s.answers.letter = g;
      s.letter = g === 0 ? 'given' : 'kept';
      w.setProp('letter', s.letter === 'kept');
      this.save();
    }
    await ui.talk(TALKS.verandahEnd);
    s.flags.verandahDone = true;
    this.save();
    await this.dinner();
  }

  private async dinner() {
    await ui.card({ title: DINNER.title, body: [this.s.flags.platesOut ? DINNER.plates : DINNER.noPlates, ...DINNER.rest] });
    await this.goBeat(4, true);
  }

  // ------------------------------------------------------------------ time passing
  placeForBeat(n: number): void {
    const start = BEAT_START[n];
    const p = this.c.player;
    if (start === 'main' || !start) {
      const sp = this.c.world.spawns.get('main');
      if (sp) p.place(sp.x, sp.z, sp.yaw);
    } else p.place(...start);
  }

  private async goBeat(n: Beat, place: boolean) {
    const s = this.s;
    s.beat = n;
    s.beatShown = false;
    s.flags.phoneRinging = false;
    ring(false);
    this.save();
    if (place) this.placeForBeat(n);
    this.apply();
    await ui.card(BEATS[n as 2 | 3 | 4]);
    s.beatShown = true;
    this.save();
    this.t.beat = 0;
    if (n === 3) {
      s.flags.knocked = true;
      this.save();
      this.apply();
      knock();
      ui.caption(CAPTIONS.knock);
    }
  }

  /** The player pressed Go in or Carry on. Pick the day up where the save left it. */
  async start(): Promise<void> {
    const s = this.s;
    this.resetTimers();
    this.apply();
    if (this.busy) return;
    this.busy = true;
    try {
      if (s.beat === 5) return await this.runEnding();
      if (s.beat === 1 && s.flags.valTalked) return await this.goBeat(2, false);
      if (s.beat === 3 && s.flags.verandahDone) return await this.dinner();
      if (!s.beatShown) return await this.goBeat(s.beat, true);
      if (s.flags.phoneRinging) { ring(true); ui.caption(CAPTIONS.phoneRings); }
      if (s.beat === 3 && s.flags.knocked && !s.flags.frontOpen) ui.caption(CAPTIONS.knock);
      if (this.valHere()) ui.caption(CAPTIONS.valCalls);
    } finally {
      this.busy = false;
    }
  }

  // ------------------------------------------------------------------ the endings
  private note(): Panel {
    const s = this.s;
    const body = [
      NOTE.intro,
      s.gutter ? NOTE.gutter.done : NOTE.gutter.not,
      s.tomatoes ? NOTE.tomatoes.done : NOTE.tomatoes.not,
      s.letter === 'given' ? NOTE.letter.given : s.letter === 'read' ? NOTE.letter.read : NOTE.letter.left,
    ];
    if (s.answers.val > 0) body.push(NOTE.valWrong);
    if (s.answers.dad > 0) body.push(NOTE.dadWrong);
    body.push(NOTE.signed);
    return { title: NOTE.title, body };
  }

  private async runEnding() {
    const s = this.s;
    this.apply();
    if (s.endStep === 0) {
      await ui.card(this.note());
      if (s.ending === 'home') {
        await ui.card(ENDINGS.home.morning);
        const [m] = await ui.talk(TALKS.morning);
        s.answers.morning = m;
        s.endStep = 1;
        this.save();
      } else {
        await ui.card(ENDINGS.stay.porch);
        await ui.card(ENDINGS.stay.sunday);
        s.endStep = 2;
        this.save();
      }
    }
    if (s.endStep === 1) {
      const sp = this.c.world.spawns.get('own');
      if (sp) this.c.player.place(sp.x, sp.z, sp.yaw);
      this.apply();
      ui.caption(CAPTIONS.ownGate, 8000);
      return;
    }
    await this.finalCard();
  }

  private async finalCard() {
    await ui.card(this.s.ending === 'home' ? ENDINGS.home.final : ENDINGS.stay.final);
    this.c.restart();
  }

  // ------------------------------------------------------------------ every frame
  tick(dt: number): void {
    const s = this.s;
    const w = this.c.world;
    if (this.valHere() && this.c.player.enabled) {
      // Val potters along the fence line while she waits.
      this.t.wander += dt;
      w.setActor('val', true, 0, Math.sin(this.t.wander * 0.35) * 0.5);
    }
    if (!this.c.player.enabled || this.busy || ui.busy() || !this.c.houseReady()) return;
    this.updateChanges(dt);

    if (s.beat === 1) {
      if (s.flags.readCard && !s.flags.valCalled) {
        this.t.sinceCard += dt;
        if (s.noticed.photo) this.t.sinceNotice += dt;
        if (this.t.sinceNotice > 4 || this.t.sinceCard > 40) {
          s.flags.valCalled = true;
          this.save();
          this.apply();
          ui.caption(CAPTIONS.valCalls);
        }
      } else if (this.valHere()) {
        this.t.valWait += dt;
        if (this.t.valWait > 30 && !this.said.valWaiting) {
          this.said.valWaiting = true;
          ui.caption(CAPTIONS.valWaiting);
        }
      }
    }
    if (s.beat === 2 && s.beatShown) {
      this.t.beat += dt;
      const busyDay = s.gutter || s.tomatoes || s.noticed.list || s.noticed.radio || this.t.beat > 60;
      if (!s.flags.dadCalled && !s.flags.phoneRinging && busyDay) this.startRinging();
      if (s.flags.dadCalled) {
        this.t.afterCall += dt;
        if (this.t.afterCall > 60 && !this.said.sitHint) {
          this.said.sitHint = true;
          ui.caption(CAPTIONS.sitHint);
        }
      }
    }
    if (s.beat === 4 && s.beatShown) {
      this.t.beat += dt;
      if (!s.flags.phoneRinging && s.answers.stay === -1 && this.t.beat > 6) this.startRinging();
    }
    if (s.flags.phoneRinging) {
      this.t.ringCaption += dt;
      if (this.t.ringCaption > 20) {
        this.t.ringCaption = 0;
        ui.caption(CAPTIONS.phoneRings);
      }
    }
  }

  private startRinging() {
    this.s.flags.phoneRinging = true;
    this.save();
    this.t.ringCaption = 0;
    ring(true);
    ui.caption(CAPTIONS.phoneRings);
  }

  // ------------------------------------------------------------------ the house getting used to you
  private centre(id: string): THREE.Vector3 | null {
    let p = this.centres.get(id);
    if (!p) {
      const m = this.c.world.interactables.get(id);
      if (!m) return null;
      p = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());
      this.centres.set(id, p);
    }
    return p;
  }

  private visible(p: THREE.Vector3): boolean {
    const cam = this.c.player.camera;
    this.projView.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projView);
    if (!this.frustum.intersectsSphere(new THREE.Sphere(p, 0.15))) return false;
    return !this.c.world.blocked(cam.position, p);
  }

  private lookingAt(p: THREE.Vector3, visible: boolean): boolean {
    const cam = this.c.player.camera;
    if (!visible || p.distanceTo(cam.position) > LOOK_DISTANCE) return false;
    const dir = p.clone().sub(cam.position).normalize();
    return dir.dot(cam.getWorldDirection(new THREE.Vector3())) > LOOK_DOT;
  }

  private updateChanges(dt: number) {
    const s = this.s;
    if (s.beat >= 5) return;
    for (const id of CHANGE_IDS) {
      const p = this.centre(id);
      if (!p) continue;
      const vis = this.visible(p);
      const looking = this.lookingAt(p, vis);
      if (!s.changed[id]) {
        if (!s.seen[id]) {
          this.watch[id] = looking ? this.watch[id] + dt : 0;
          if (this.watch[id] > LOOK_SECONDS) {
            s.seen[id] = true;
            this.watch[id] = 0;
            this.save();
          }
          continue;
        }
        if (!CHANGE_GATE[id](s)) continue;
        this.unseen[id] = vis ? 0 : this.unseen[id] + dt;
        if (this.unseen[id] > UNSEEN_SECONDS) {
          s.changed[id] = true;
          this.save();
          this.apply();
        }
      } else if (!s.noticed[id]) {
        this.watch[id] = looking ? this.watch[id] + dt : 0;
        if (this.watch[id] > LOOK_SECONDS) this.notice(id, true);
      } else if (this.untold.has(id) && looking) {
        const t = this.untold.get(id)! + dt;
        this.untold.set(id, t);
        if (t > TELL_SECONDS) {
          this.untold.delete(id);
          ui.caption(NOTICES[id]);
        }
      }
    }
  }

  /** Seen after it changed. The words come later, and only if the player keeps looking (see TELL_SECONDS). */
  private notice(id: ChangeId, tellLater: boolean) {
    const s = this.s;
    if (s.noticed[id]) return;
    s.noticed[id] = true;
    this.save();
    if (tellLater) this.untold.set(id, 0);
    else this.untold.delete(id);
  }
}

/** The photo on the lounge shelf, drawn in the browser for the greybox: the step, two people or one. */
function drawLoungePhoto(changed: boolean): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const g = c.getContext('2d')!;
  g.fillStyle = '#cfdbe0';
  g.fillRect(0, 0, 256, 60);
  g.fillStyle = '#e8dcbc';
  g.fillRect(0, 40, 256, 112);
  g.strokeStyle = 'rgba(150,130,100,0.35)';
  for (let y = 48; y < 150; y += 10) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  g.fillStyle = '#2f6d6a';
  g.fillRect(168, 50, 46, 100);
  g.fillStyle = '#8a6a4a';
  g.fillRect(0, 140, 256, 20);
  g.fillStyle = '#b7a58a';
  g.fillRect(0, 160, 256, 32);
  const person = (x: number, shirt: string, waving: boolean) => {
    g.fillStyle = shirt;
    g.fillRect(x - 15, 98, 30, 44);
    g.fillStyle = '#4a4a52';
    g.fillRect(x - 15, 138, 30, 10);
    g.fillRect(x - 15, 146, 10, 26);
    g.fillRect(x + 5, 146, 10, 26);
    g.fillStyle = '#e0b896';
    g.beginPath(); g.arc(x, 86, 12, 0, Math.PI * 2); g.fill();
    if (waving) { g.fillStyle = shirt; g.save(); g.translate(x + 14, 102); g.rotate(-0.9); g.fillRect(0, -4, 30, 8); g.restore(); }
  };
  if (changed) person(118, '#6a5a4a', true);
  else {
    person(92, '#3f6b8a', false);
    person(140, '#6a5a4a', false);
    g.fillStyle = '#d8b878';
    g.save(); g.translate(70, 150); g.rotate(-0.12); g.fillRect(0, 0, 110, 7); g.restore();
  }
  g.fillStyle = 'rgba(255,220,170,0.2)';
  g.fillRect(0, 0, 256, 192);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false; // the same UV convention as the glTF photos
  return t;
}
