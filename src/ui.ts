// The game's dialogs: looking closely (with buttons for jobs), talking (choices), and full-screen cards.
// Each returns a promise, so the story can be written in order with await.
import { GOAL, UI, type Card, type Panel, type Step } from './content';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const para = (t: string) => Object.assign(document.createElement('p'), { textContent: t });

export interface Action { label: string; run: () => Card | void }
export interface InspectOpts {
  /** The Otherwhere card's ticket look. */
  isCard?: boolean;
  /** Buttons that do a job, shown beside Back. */
  actions?: Action[];
  /** A find: what you now know about them, shown once. */
  note?: string;
  /** Instead of the card's lines (the list of what you know). */
  nodes?: HTMLElement[];
}

let onOpen: () => void = () => {};
let onClose: () => void = () => {};
/** The player stops while any dialog is open and starts again when the last one closes. */
export function bindPlayer(open: () => void, close: () => void): void {
  onOpen = open;
  onClose = close;
}

export const busy = () =>
  $<HTMLDialogElement>('inspect').open || $<HTMLDialogElement>('talk').open || !$('card').hidden;

// ------------------------------------------------------------------ looking closely
function fillInspect(card: Card, base: string, opts: InspectOpts, done: () => void) {
  $('insp-title').textContent = card.title;
  const img = $<HTMLImageElement>('insp-img');
  img.hidden = !card.image;
  if (card.image) { img.src = base + card.image; img.alt = card.alt ?? ''; }
  $('insp-body').replaceChildren(...(opts.nodes ?? card.body.map(para)));
  const n = $('insp-note');
  n.hidden = !opts.note;
  n.textContent = opts.note ? `${GOAL.noted}: ${opts.note}` : '';
  $('inspect').className = opts.isCard ? 'card' : card.hand ? `hand ${card.hand}` : opts.nodes ? 'notes' : '';
  $('insp-actions').replaceChildren(...(opts.actions ?? []).map((a) => {
    const b = Object.assign(document.createElement('button'), { textContent: a.label });
    b.addEventListener('click', () => {
      const next = a.run();
      if (next) fillInspect(next, base, {}, done); // show what happened, with only Back
      else done();
      $('insp-close').focus();
    });
    return b;
  }));
}

export function inspect(card: Card, base: string, opts: InspectOpts = {}): Promise<void> {
  return new Promise((resolve) => {
    const dlg = $<HTMLDialogElement>('inspect');
    const close = () => dlg.close();
    fillInspect(card, base, opts, close);
    onOpen();
    dlg.showModal();
    ($('insp-actions').querySelector('button') ?? $('insp-close')).focus();
    dlg.addEventListener('close', () => { onClose(); resolve(); }, { once: true });
  });
}
$('insp-close').addEventListener('click', () => $<HTMLDialogElement>('inspect').close());

// ------------------------------------------------------------------ talking
/** Plays a conversation. Resolves with the index of each choice made, in order. Escape does not skip it. */
export function talk(steps: Step[], who?: (w: string) => string): Promise<number[]> {
  const dlg = $<HTMLDialogElement>('talk');
  const whoEl = $('talk-who');
  const say = $('talk-say');
  const choices = $('talk-choices');
  const next = $<HTMLButtonElement>('talk-next');
  next.textContent = UI.next;
  const picked: number[] = [];

  const line = (w: string, text: string) => {
    whoEl.textContent = who ? who(w) : w;
    say.textContent = text;
    say.classList.toggle('narration', !w);
  };
  const waitNext = () => new Promise<void>((res) => {
    choices.replaceChildren();
    next.hidden = false;
    next.focus();
    next.onclick = () => res();
  });
  const waitChoice = (opts: string[]) => new Promise<number>((res) => {
    next.hidden = true;
    choices.replaceChildren(...opts.map((t, i) => {
      const b = document.createElement('button');
      b.dataset.choice = String(i);
      b.append(Object.assign(document.createElement('span'), { className: 'n', textContent: `${i + 1}.` }), t);
      b.addEventListener('click', () => res(i));
      return b;
    }));
    keyPick = (i) => { if (i < opts.length) res(i); };
    (choices.firstElementChild as HTMLElement).focus();
  });
  let keyPick: ((i: number) => void) | null = null;
  const onKey = (e: KeyboardEvent) => {
    const n = Number(e.key);
    if (keyPick && n >= 1 && n <= 3) { e.preventDefault(); keyPick(n - 1); }
  };
  const noCancel = (e: Event) => e.preventDefault();

  return (async () => {
    onOpen();
    dlg.addEventListener('cancel', noCancel);
    dlg.addEventListener('keydown', onKey);
    if (!dlg.open) dlg.showModal();
    for (const s of steps) {
      line(s.who, s.say);
      if (s.choices) {
        const i = await waitChoice(s.choices.map((c) => c.text));
        keyPick = null;
        picked.push(i);
        line(s.who, s.choices[i].reply);
      }
      await waitNext();
    }
    dlg.removeEventListener('cancel', noCancel);
    dlg.removeEventListener('keydown', onKey);
    dlg.close();
    onClose();
    return picked;
  })();
}

// ------------------------------------------------------------------ cards (time passing, the endings)
export function card(p: Panel): Promise<void> {
  return new Promise((resolve) => {
    $('card-kicker').textContent = p.kicker ?? '';
    $('card-kicker').hidden = !p.kicker;
    $('card-title').textContent = p.title;
    $('card-body').replaceChildren(...p.body.map(para));
    const go = $<HTMLButtonElement>('card-go');
    go.textContent = p.button ?? UI.carryOn;
    onOpen();
    $('card').hidden = false;
    go.focus();
    go.onclick = () => {
      $('card').hidden = true;
      onClose();
      resolve();
    };
  });
}

// ------------------------------------------------------------------ captions and toasts
// Captions queue: each stays up at least MIN_CAPTION ms, so two things that happen together are both read.
const MIN_CAPTION = 3000;
let captionQueue: [string, number][] = [];
let captionNow = '';
let captionSince = 0;
let captionTimer = 0;
function nextCaption() {
  clearTimeout(captionTimer);
  const el = $('caption');
  const next = captionQueue.shift();
  if (!next) {
    el.hidden = true;
    captionNow = '';
    captionTimer = 0;
    return;
  }
  const [text, ms] = next;
  captionNow = text;
  captionSince = performance.now();
  el.textContent = text;
  el.hidden = false;
  captionTimer = window.setTimeout(nextCaption, captionQueue.length ? MIN_CAPTION : ms);
}
export function caption(text: string, ms = 6000): void {
  if (text === captionNow || captionQueue.some(([t]) => t === text)) return;
  captionQueue.push([text, ms]);
  if (!captionNow) return nextCaption();
  const shown = performance.now() - captionSince;
  clearTimeout(captionTimer);
  captionTimer = window.setTimeout(nextCaption, Math.max(0, MIN_CAPTION - shown));
}
export function clearCaptions(): void {
  captionQueue = [];
  nextCaption();
}
/** Is a caption on screen right now? */
export const captioning = () => !!captionNow;

let toastTimer = 0;
export function toast(text: string, ms: number): void {
  const el = $('toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (el.hidden = true), ms);
}
