// Run every Blender asset script headless, then compress the results for the web.
// Usage: npm run blender [-- kitchen photo_gate]
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

const all = readdirSync('tools/blender').filter((f) => f.endsWith('.py') && !['lib.py', 'kit.py'].includes(f)).map((f) => f.slice(0, -3));
const pick = process.argv.slice(2);
for (const name of pick.length ? pick : all) {
  console.log(`blender: ${name}`);
  execFileSync('blender', ['-b', '-P', `tools/blender/${name}.py`], { stdio: ['ignore', 'ignore', 'inherit'] });
}
execFileSync('node', ['scripts/assets.mjs'], { stdio: 'inherit' });
