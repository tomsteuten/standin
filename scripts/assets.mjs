// Compress Blender output (assets/build/) into what the game ships (public/).
//   *.glb  -> public/models/*.glb   meshopt geometry, WebP textures
//   photo_*.png and assets/raw/*.png|jpg -> public/img/*.webp
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, meshopt, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { existsSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';

mkdirSync('public/models', { recursive: true });
mkdirSync('public/img', { recursive: true });
const kb = (p) => `${(statSync(p).size / 1024).toFixed(0)} KB`;

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

const build = 'assets/build';
for (const f of existsSync(build) ? readdirSync(build) : []) {
  const src = join(build, f);
  if (f.endsWith('.glb')) {
    const doc = await io.read(src);
    await doc.transform(
      dedup(),
      weld(),
      // keep UVs on SWAP_ meshes: their texture is only assigned at runtime
      prune({ keepExtras: true, keepAttributes: true }),
      // Baked light atlases: WebP keeps them small; quality 82 hides banding.
      textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 82 }),
      meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
    );
    const out = join('public/models', f);
    await io.write(out, doc);
    console.log(`${src} (${kb(src)}) -> ${out} (${kb(out)})`);
  } else if (f.startsWith('photo_') && f.endsWith('.png')) {
    const out = join('public/img', basename(f, '.png') + '.webp');
    await sharp(src).webp({ quality: 80 }).toFile(out);
    console.log(`${src} -> ${out} (${kb(out)})`);
  }
}

// Images from the owner (ChatGPT) override the Blender placeholders of the same name.
const raw = 'assets/raw';
for (const f of existsSync(raw) ? readdirSync(raw) : []) {
  if (!/\.(png|jpe?g|webp)$/i.test(f)) continue;
  const out = join('public/img', f.replace(/\.(png|jpe?g|webp)$/i, '.webp'));
  await sharp(join(raw, f)).resize({ width: 600, height: 600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toFile(out);
  console.log(`${join(raw, f)} -> ${out} (${kb(out)})`);
}
