import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// "v0.5.0 · abc1234" on the opening card, so a phone shows which build it has.
const version = JSON.parse(readFileSync('package.json', 'utf8')).version as string;
let commit = '';
try { commit = execSync('git rev-parse --short HEAD').toString().trim(); } catch { /* not a git checkout */ }

export default defineConfig({
  base: '/standin/',
  define: { __BUILD__: JSON.stringify(commit ? `v${version} · ${commit}` : `v${version}`) },
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 800 },
});
