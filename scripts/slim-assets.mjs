/**
 * Cuts downloaded assets down to what the game uses: unused animations go, textures larger than
 * their budget are shrunk, and costly glass is made plainly see-through. Safe to run again; a file that
 * already fits is not rewritten.
 * How to run it: "Keeping assets small" in the README.
 */
import { readdirSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { CLIPS } from '../src/client/scene/clips.ts';
import { DEFAULT_BUDGET, TEXTURE_BUDGETS } from './asset-budgets.ts';

const root = new URL('../public/assets/', import.meta.url).pathname;
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

async function slimAnimations(path) {
  const doc = await io.read(path);
  const file = doc.getRoot();
  const unused = file.listAnimations().filter((a) => !CLIPS.includes(a.getName()));
  if (!unused.length && !file.listMeshes().length) return;
  // a clip does not take its tracks with it, and their data would stay in the file
  for (const clip of unused) for (const part of [...clip.listChannels(), ...clip.listSamplers(), clip]) part.dispose();
  // only the bones are read from this file, not the body drawn on them
  file.listMeshes().forEach((m) => m.dispose());
  file.listSkins().forEach((s) => s.dispose());
  await doc.transform(prune({ keepLeaves: true })); // leaf bones (hands, toes) must stay
  await io.write(path, doc);
  console.log('animations cut to', CLIPS.length);
}

/** texture pixels per metre of surface, for the part of the model that shows it most coarsely */
function detail(doc, texture) {
  let area = 0;
  let uvArea = 0;
  for (const node of doc.getRoot().listNodes()) {
    const m = node.getWorldMatrix();
    for (const prim of node.getMesh()?.listPrimitives() ?? []) {
      const mat = prim.getMaterial();
      const used = [mat.getBaseColorTexture(), mat.getNormalTexture(), mat.getMetallicRoughnessTexture(), mat.getOcclusionTexture()];
      const position = prim.getAttribute('POSITION');
      const uv = prim.getAttribute('TEXCOORD_0');
      const index = prim.getIndices();
      if (!used.includes(texture) || !uv || !index) continue;
      for (let i = 0; i < index.getCount(); i += 3) {
        const corners = [0, 1, 2].map((k) => index.getScalar(i + k));
        const [a, b, c] = corners.map((v) => {
          const p = position.getElement(v, []);
          return [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
        });
        const u = b.map((v, k) => v - a[k]);
        const w = c.map((v, k) => v - a[k]);
        area += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
        const [s, t, q] = corners.map((v) => uv.getElement(v, []));
        uvArea += Math.abs((t[0] - s[0]) * (q[1] - s[1]) - (q[0] - s[0]) * (t[1] - s[1])) / 2;
      }
    }
  }
  return area ? texture.getSize()[0] * Math.sqrt(uvArea / area) : Infinity;
}

async function slimTextures(path, budget) {
  const doc = await io.read(path);
  let changed = 0;
  for (const texture of doc.getRoot().listTextures()) {
    const [from] = texture.getSize();
    let side = Math.min(from, budget.max);
    if (budget.perMetre) {
      let spare = detail(doc, texture) * (side / from);
      while (spare !== Infinity && side / 2 >= budget.min && spare / 2 >= budget.perMetre) [side, spare] = [side / 2, spare / 2];
    }
    if (side >= from) continue;
    const normal = doc.getRoot().listMaterials().some((m) => m.getNormalTexture() === texture);
    const image = sharp(texture.getImage()).resize(side, side, { kernel: 'lanczos3' });
    // bumps show compression blocks far more than colour does
    texture.setImage(await image.webp(normal ? { lossless: true } : { quality: 92 }).toBuffer()).setMimeType('image/webp');
    changed++;
  }
  if (!changed) return;
  await io.write(path, doc);
  console.log(path.split('/').pop(), 'textures shrunk:', changed);
}

/**
 * A "transmission" material makes the renderer draw the whole scene a second time whenever it is in view,
 * even for a window a few centimetres across. A dark, plainly see-through pane looks the same at that size.
 */
async function plainGlass(path) {
  const doc = await io.read(path);
  const glass = doc.getRoot().listMaterials().filter((m) => m.getExtension('KHR_materials_transmission'));
  if (!glass.length) return;
  for (const material of glass) {
    const [r, g, b] = material.getBaseColorFactor();
    material.setExtension('KHR_materials_transmission', null).setAlphaMode('BLEND').setBaseColorFactor([r * 0.05, g * 0.05, b * 0.05, 0.75]);
  }
  doc.getRoot().listExtensionsUsed().find((e) => e.extensionName === 'KHR_materials_transmission')?.dispose();
  await io.write(path, doc);
  console.log(path.split('/').pop(), 'glass made plain:', glass.length);
}

await slimAnimations(`${root}soldier/animations.glb`);
for (const file of readdirSync(`${root}models`).filter((f) => f.endsWith('.glb'))) {
  await slimTextures(`${root}models/${file}`, TEXTURE_BUDGETS[file.replace('.glb', '')] ?? DEFAULT_BUDGET);
  await plainGlass(`${root}models/${file}`);
}
