// The phone-on-4G budget. Fails the build if the first load grows past it.
// First load = everything in dist/ except sound, which loads only after the first tap.
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';

const BUDGET_KB = 1500; // see CLAUDE.md "Budget"
// Two games share the site: the first-person one, and the dollhouse test (?dollhouse). A player loads one or the other,
// so each is counted with the shared code and its own rooms and pictures (doll_*).
// Rooms after the first load behind it, so they are reported on their own (list what they bring here: see src/doll/sets.ts).
const LATER = { verandah: ['doll_verandah.glb', 'doll_letter.webp'] };
const later = Object.values(LATER).flat();
const files = [];
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) { if (f !== 'sound') walk(p); continue; }
    // Text compresses on the wire; count gzip size for it, raw size for binaries.
    const size = /\.(js|css|html|json|svg)$/.test(f) ? gzipSync(readFileSync(p)).length : statSync(p).size;
    files.push({ f, size, text: /\.(js|css|html)$/.test(f) });
  }
};
walk('dist');
let over = false;
for (const [name, mine] of [['first person', (f) => !f.startsWith('doll_')], ['dollhouse', (f) => f.startsWith('doll_') && !later.includes(f)]]) {
  const kb = Math.round(files.filter((x) => x.text || mine(x.f)).reduce((a, x) => a + x.size, 0) / 1024);
  console.log(`first load, ${name}: ${kb} KB of ${BUDGET_KB} KB budget`);
  over ||= kb > BUDGET_KB;
}
for (const [room, names] of Object.entries(LATER)) {
  const mine = files.filter((x) => names.includes(x.f));
  if (mine.length !== names.length) { console.error(`budget.mjs lists files the ${room} doesn't have.`); process.exit(1); }
  console.log(`loads later, ${room}: ${Math.round(mine.reduce((a, x) => a + x.size, 0) / 1024)} KB`);
}
if (over) { console.error('Over the first-load budget.'); process.exit(1); }
