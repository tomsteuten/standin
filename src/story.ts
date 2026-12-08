// The day: what each thing does when you look at it, what sets each beat going, the unseen changes,
// Val's first minute, and the endings. Wording comes from content.ts; the order of events is
// docs/design.md "The script". Merged in phase 3 from the two phase 2 branches: main's first minutes
// (the finds, Val through the window, changes you catch yourself) and PR #3's whole day.
import * as THREE from 'three';
import {
  ACTIONS, BEATS, CAPTIONS, CARDS, DINNER, ENDINGS, FINDS, GOAL, LABELS, LABELS_WHEN, NOTE, NOTICES, TALKS, VAL,
  type Card, type ChangeId, type FindId, type Panel, type ThingId,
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
  /** What's under the crosshair (a calm moment has nothing there). */
  target: () => string | null;
  /** A find was added: update the goal on screen. */
  onFind: (all: boolean) => void;
}

/** Where each beat starts when time jumps (three.js: x east, z south; yaw 0 = north, -pi/2 = east). */
const BEAT_START: Record<number, [number, number, number] | 'main'> = {
  2: [-1.5, -3.1, -0.7], // the back step, facing Val's fence with the gutter to the left (the yard-step place)
  3: [-5.6, 3.0, -Math.PI / 2], // in front of the couch, facing the hall
  4: 'main', // the kitchen
};
/** Dad moves from the flyscreen to the verandah step (offsets from where Blender put him). */
const DAD_ON_STEP: [number, number, number] = [-1.74, 0.9, -0.45];

/** Val's sunhat along the back fence: offsets east of where Blender put her (x -4.5). */
const VAL_STOP = 4.3; // framed in the kitchen window's left pane
const VAL_GONE = 12;
type ValStage = 'away' | 'arriving' | 'waiting' | 'talking' | 'leaving' | 'gone';

/** When each change may happen (it also has to have been looked at once, and be out of sight). */
const CHANGE_GATE: Record<ChangeId, (s: State) => boolean> = {
  photo: () => true, // the first minute: look at the photo, turn away, and it changes (phase 2)
  mug: (s) => s.noticed.photo,
  list: (s) => s.beat >= 2,
  radio: (s) => s.beat >= 2,
  lamp: (s) => s.beat >= 3,
  loungephoto: (s) => s.beat >= 3,
};
/** The lamp is seen (on or off) from across the room; the rest have to be looked at closely first. */
const SEEN_BY_LOOKING: ChangeId[] = ['lamp'];
const UNSEEN_SECONDS = 1.2; // out of sight this long, and it changes
const LOOK_SECONDS = 0.6; // looked at directly this long counts as seeing it (the lamp)
const STARE_SECONDS = 7; // stood looking straight at a change this long without seeing it: say it in words
const GLINT_AGAIN = 20; // a change glints again this long after it happened, until it's noticed
const LOOK_DISTANCE = 4.5;
const LOOK_DOT = 0.92;
const CALM_SECONDS = 3.5; // midday comes at a calm moment, never over something you're about to tap

export class Story {
  private busy = false;
  private t = { play: 0, sinceVal: 0, calm: 0, beat: 0, ringCaption: 0, afterCall: 0 };
  private said = { sitHint: false, hallDoor: false, hallPending: false };
  private unseen = {} as Record<ChangeId, number>;
  private watch = {} as Record<ChangeId, number>;
  private stare = {} as Record<ChangeId, number>;
  private since = {} as Record<ChangeId, number>;
  private centres = new Map<string, THREE.Vector3>();
  private frustum = new THREE.Frustum();
  private projView = new THREE.Matrix4();
  private loungeTex: [THREE.Texture, THREE.Texture] | null = null;
  /** Looked at this session (things stop glinting once tried). */
  private tried = new Set<string>();
  private val = { stage: 'away' as ValStage, t: 0, calls: 0, dx: 0 };

  constructor(private c: StoryContext) {
    this.resetTimers();
  }

  private get s() { return this.c.state(); }
  private save() { this.c.save(); }

  resetTimers(): void {
    this.t = { play: 0, sinceVal: 0, calm: 0, beat: 0, ringCaption: 0, afterCall: 0 };
    this.said = { sitHint: false, hallDoor: false, hallPending: false };
    for (const id of CHANGE_IDS) { this.unseen[id] = 0; this.watch[id] = 0; this.stare[id] = 0; this.since[id] = 0; }
    this.tried.clear();
  }

  /** Seconds of play this session (tests set it to skip waiting for Val). */
  get playTime() { return this.t.play; }
  set playTime(v: number) { this.t.play = v; }
  get valStage() { return this.val.stage; }
  get valWaiting() { return this.val.stage === 'waiting'; }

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
    w.setDoor('hall', s.flags.readCard, true);
    if (this.c.houseReady()) {
      w.setDoor('front', s.beat === 3 && s.flags.frontOpen && !s.flags.verandahDone, true);
      w.setDoor('fly', s.beat === 3 && s.flags.dadOnStep && !s.flags.verandahDone, true);
      const dad = s.beat === 3 && s.flags.knocked && !s.flags.verandahDone;
      const [dx, dz, dy] = s.flags.dadOnStep ? DAD_ON_STEP : [0, 0, 0];
      w.setActor('dad', dad, dx, dz, dy);
      w.setLamp('bedroom', s.changed.lamp);
      w.setProp('letter', ['sealed', 'read', 'kept'].includes(s.letter));
      w.setProp('leaves', !s.gutter);
      this.showLoungePhoto();
    }
    this.resetVal();
    this.showPhoto();
  }

  private resetVal() {
    const s = this.s;
    const stage: ValStage = s.beat !== 1 || s.flags.valTalked ? 'gone' : s.flags.valCalled ? 'waiting' : 'away';
    this.valGo(stage);
    this.val.calls = stage === 'waiting' ? 1 : 0;
    this.val.dx = stage === 'waiting' ? VAL_STOP : 0;
    this.placeVal();
  }

  private valGo(stage: ValStage) {
    this.val.stage = stage;
    this.val.t = 0;
  }

  private placeVal(dy = 0) {
    const v = this.val;
    this.c.world.setActor('val', v.stage !== 'away' && v.stage !== 'gone', v.dx, 0, dy);
  }

  private showPhoto() {
    const mesh = this.c.world.swaps.get('photo');
    const t = this.s.changed.photo ? this.c.photoTex.left : this.c.photoTex.stayed;
    if (!mesh || !t) return;
    const m = mesh.material as THREE.MeshBasicMaterial;
    m.map = t;
    m.color.set(0xe2ddd3); // sit the print into the room's morning light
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
      case 'window': case 'val': return this.valWaiting;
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

  /** Should this thing glint? Things you haven't looked at yet, things waiting on you, and changes not yet caught. */
  wantsGlint(id: string): boolean {
    const s = this.s;
    if (!this.available(id)) return false;
    switch (id as ThingId) {
      case 'window': return true;
      case 'val': case 'dad': return false; // people move; their names under the crosshair do the work
      case 'card': return !s.flags.readCard;
      case 'phone': return s.flags.phoneRinging || !this.tried.has(id);
      case 'plates': return (s.flags.dadCalled && !s.flags.platesOut && s.beat <= 3) || !this.tried.has(id);
      case 'couch': return (s.beat === 2 && s.flags.dadCalled) || !this.tried.has(id);
      case 'frontdoor': return (s.beat === 3 && s.flags.knocked && !s.flags.frontOpen) || !this.tried.has(id);
      case 'gutter': return !s.gutter && (s.beat === 2 || !this.tried.has(id));
      case 'tomatoes': return !s.tomatoes && (s.beat === 2 || !this.tried.has(id));
    }
    if ((CHANGE_IDS as string[]).includes(id)) {
      const c = id as ChangeId;
      if (s.changed[c] && !s.noticed[c] && this.since[c] > GLINT_AGAIN) return true;
    }
    if ((FINDS as readonly string[]).includes(id) && s.beat === 1) return !s.finds.includes(id as FindId);
    return !this.tried.has(id);
  }

  // ------------------------------------------------------------------ looking closely and doing things
  async interact(id: string): Promise<void> {
    if (this.busy || ui.busy() || !this.available(id)) return;
    this.busy = true;
    try {
      this.tried.add(id);
      await this.doInteract(id as ThingId);
    } finally {
      this.busy = false;
      this.t.calm = 0;
    }
  }

  private show(key: string, opts: ui.InspectOpts = {}) {
    return ui.inspect(CARDS[key], this.c.base, opts);
  }

  /** A find, the first time: what you now know about them. */
  private find(id: string): string | undefined {
    const s = this.s;
    if (!(FINDS as readonly string[]).includes(id) || s.finds.includes(id as FindId)) return undefined;
    s.finds.push(id as FindId);
    this.justFoundAll = s.finds.length === FINDS.length;
    this.save();
    this.c.onFind(s.finds.length === FINDS.length);
    return CARDS[id].note;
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
      case 'photo': case 'mug': case 'list': case 'radio': case 'lamp': case 'loungephoto': {
        if (s.changed[id]) {
          s.noticed[id] = true; // looking closely at it again is catching it
          this.save();
          await this.show(`${id}_changed`, { note: this.find(id) });
        } else {
          s.seen[id] = true;
          this.save();
          await this.show(id, { note: this.find(id) });
        }
        this.afterFind();
        return;
      }
      case 'calendar':
        await this.show('calendar', { note: this.find(id) });
        this.afterFind();
        return;
      case 'plates':
        if (s.flags.platesOut) return this.show('plates_done');
        if (s.flags.dadCalled && s.beat <= 3 && !s.flags.verandahDone) {
          return this.show('plates', { actions: [this.act(ACTIONS.plates, 'plates_done', () => (s.flags.platesOut = true))] });
        }
        return this.show('plates');
      case 'window': case 'val':
        return this.talkToVal();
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
      case 'dad':
        return this.sitWithDad();
      case 'owndoor':
        s.endStep = 2;
        this.save();
        return this.finalCard();
      case 'door': case 'gate':
        return this.show(id);
    }
  }
  private justFoundAll = false;

  /** The last of the four: say so once the closer look is closed. */
  private afterFind() {
    if (!this.justFoundAll) return;
    this.justFoundAll = false;
    ui.toast(GOAL.all, 4000);
  }

  /** A button on a card that does a job, then shows what happened. */
  private act(label: string, after: string, run: () => void): ui.Action {
    return { label, run: (): Card => { run(); this.save(); return CARDS[after]; } };
  }

  private openHall() {
    this.c.world.setDoor('hall', true, this.c.reducedMotion());
    if (!this.said.hallDoor) {
      this.said.hallDoor = true;
      ui.caption(CAPTIONS.hallDoorOpens);
    }
  }

  /** Called when the rest of the house has loaded. */
  houseLoaded(): void {
    this.centres.clear();
    this.apply();
  }

  // ------------------------------------------------------------------ Val, over the back fence
  // She arrives within the first minute (sooner once you've started looking), calls through the open
  // window until you come over, asks one thing, and leaves. A panel opens only when you go to her.
  private async talkToVal() {
    if (!this.valWaiting) return;
    const s = this.s;
    this.valGo('talking');
    ui.clearCaptions();
    const [a] = await ui.talk(TALKS.val);
    s.answers.val = a;
    s.flags.valTalked = true;
    this.save();
    this.valGo('leaving');
    this.t.sinceVal = 0;
  }

  private valCall() {
    ui.caption(`${VAL.name}: “${VAL.calls[this.val.calls]}”`, 4500);
    this.val.calls++;
  }

  private updateVal(dt: number) {
    const v = this.val;
    const s = this.s;
    v.t += dt;
    switch (v.stage) {
      case 'away':
        if (s.beat === 1 && (this.t.play > 40 || (this.t.play > 14 && (s.finds.length > 0 || s.flags.readCard)))) {
          this.valGo('arriving');
        }
        break;
      case 'arriving':
        v.dx += 0.95 * dt;
        if (v.dx >= VAL_STOP) {
          v.dx = VAL_STOP;
          this.valGo('waiting');
          s.flags.valCalled = true;
          this.save();
          this.valCall();
          this.placeVal();
        } else this.placeVal(Math.abs(Math.sin(v.t * 5.5)) * 0.035);
        break;
      case 'waiting':
        // A small idle sway, then another call if you haven't come over.
        this.placeVal(Math.sin(v.t * 1.3) * 0.008);
        if (v.calls < VAL.calls.length && v.t > 16 * v.calls) this.valCall();
        break;
      case 'leaving':
        v.dx += 0.95 * dt;
        if (v.dx > VAL_GONE) { this.valGo('gone'); this.placeVal(); } else this.placeVal(Math.abs(Math.sin(v.t * 5.5)) * 0.035);
        break;
    }
  }

  /** Test hook: skip Val's walk along the fence. */
  valArrives(): void {
    if (this.val.stage !== 'away' && this.val.stage !== 'arriving') return;
    this.val.dx = VAL_STOP - 0.01;
    this.valGo('arriving');
  }

  // ------------------------------------------------------------------ the phone and the door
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
    ui.clearCaptions();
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
      if (s.beat === 3 && s.flags.verandahDone) return await this.dinner();
      if (!s.beatShown) return await this.goBeat(s.beat, true);
      if (s.flags.phoneRinging) { ring(true); ui.caption(CAPTIONS.phoneRings); }
      if (s.beat === 3 && s.flags.knocked && !s.flags.frontOpen) ui.caption(CAPTIONS.knock);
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
    const playing = this.c.player.enabled && !this.busy && !ui.busy();
    if (playing) this.t.play += dt;
    this.updateVal(dt);
    if (!playing) { this.t.calm = 0; return; }
    this.updateChanges(dt);

    if (s.beat === 1 && s.flags.valTalked && this.val.stage === 'gone') {
      // Midday comes at a calm moment, once you've had the morning: all four finds and the photo caught,
      // or a couple of minutes after Val's gone.
      this.t.sinceVal += dt;
      const ready = (s.finds.length === FINDS.length && s.noticed.photo) || this.t.sinceVal > 120;
      const calm = !this.c.target() && !ui.captioning() && !this.c.player.onRoute;
      this.t.calm = ready && calm ? this.t.calm + dt : 0;
      if (this.t.calm > CALM_SECONDS && this.c.houseReady()) void this.run(() => this.goBeat(2, true));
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

  /** Run a story step that opens dialogs, one at a time. */
  private async run(f: () => Promise<void>) {
    if (this.busy) return;
    this.busy = true;
    try { await f(); } finally { this.busy = false; this.t.calm = 0; }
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
      const m = this.c.world.interactables.get(id) ?? this.c.world.swaps.get(id);
      if (!m) return null;
      p = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());
      this.centres.set(id, p);
    }
    return p;
  }

  /** In view, and not behind a wall. */
  visible(p: THREE.Vector3, margin = 0.15): boolean {
    const cam = this.c.player.camera;
    this.projView.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projView);
    if (!this.frustum.intersectsSphere(new THREE.Sphere(p, margin))) return false;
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
      const vis = this.visible(p, 0.25);
      const looking = this.lookingAt(p, vis);
      if (!s.changed[id]) {
        if (!s.seen[id]) {
          if (!SEEN_BY_LOOKING.includes(id)) continue;
          this.watch[id] = looking ? this.watch[id] + dt : 0;
          if (this.watch[id] > LOOK_SECONDS) {
            s.seen[id] = true;
            this.save();
          }
          continue;
        }
        if (!CHANGE_GATE[id](s)) continue;
        this.unseen[id] = vis ? 0 : this.unseen[id] + dt;
        if (this.unseen[id] > UNSEEN_SECONDS) {
          s.changed[id] = true;
          this.since[id] = 0;
          this.save();
          this.apply();
        }
      } else if (!s.noticed[id]) {
        this.since[id] += dt;
        // The player should catch it themselves (by looking closely). Only someone who has stood looking
        // straight at it for a while without seeing it gets the words.
        this.stare[id] = looking ? this.stare[id] + dt : this.stare[id];
        if (this.stare[id] > STARE_SECONDS) {
          s.noticed[id] = true;
          this.save();
          ui.caption(NOTICES[id], 6000);
        }
      }
    }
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
