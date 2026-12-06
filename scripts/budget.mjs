// The phone-on-4G budget. Fails the build if the first load grows past it.
// First load = everything in dist/ except sound, which loads only after the first tap.
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';

const BUDGET_KB = 1500; // see CLAUDE.md "Budget"
let total = 0;
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) { if (f !== 'sound') walk(p); continue; }
    // Text compresses on the wire; count gzip size for it, raw size for binaries.
    const size = /\.(js|css|html|json|svg)$/.test(f) ? gzipSync(readFileSync(p)).length : statSync(p).size;
    total += size;
  }
};
walk('dist');
const kb = Math.round(total / 1024);
console.log(`first load: ${kb} KB of ${BUDGET_KB} KB budget`);
if (kb > BUDGET_KB) { console.error('Over the first-load budget.'); process.exit(1); }
