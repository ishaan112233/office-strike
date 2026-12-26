import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { DEFAULT_BUDGET, TEXTURE_BUDGETS } from '../scripts/asset-budgets';
import { CLIPS } from '../src/client/scene/clips';

const ASSETS = 'public/assets';

/** the description and the data of a .glb file */
function glb(path: string) {
  const file = readFileSync(path);
  const length = file.readUInt32LE(12);
  return { json: JSON.parse(file.toString('utf8', 20, 20 + length)), data: file.subarray(28 + length), size: file.length };
}

/** width of a WebP picture */
function width(image: Buffer): number {
  const kind = image.toString('ascii', 12, 16);
  if (kind === 'VP8 ') return image.readUInt16LE(26) & 0x3fff;
  if (kind === 'VP8L') return (image.readUInt32LE(21) & 0x3fff) + 1;
  return image.readUIntLE(24, 3) + 1;
}

it('ships only the animations the game plays', () => {
  const { json, size } = glb(`${ASSETS}/soldier/animations.glb`);
  expect(json.animations.map((a: { name: string }) => a.name).sort()).toEqual([...CLIPS].sort());
  expect(size).toBeLessThan(2 * 1024 * 1024);
});

it.each(readdirSync(`${ASSETS}/models`))('%s keeps to its texture budget', (file) => {
  const budget = TEXTURE_BUDGETS[file.replace('.glb', '')] ?? DEFAULT_BUDGET;
  const { json, data } = glb(`${ASSETS}/models/${file}`);
  for (const image of json.images ?? []) {
    const view = json.bufferViews[image.bufferView];
    expect(width(data.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength))).toBeLessThanOrEqual(budget.max);
  }
});

// one see-through ("transmission") material makes the renderer draw the whole scene a second time
it.each(readdirSync(`${ASSETS}/models`))('%s does not make the whole scene be drawn twice', (file) => {
  const { json } = glb(`${ASSETS}/models/${file}`);
  expect((json.materials ?? []).filter((m: { extensions?: object }) => m.extensions && 'KHR_materials_transmission' in m.extensions)).toEqual([]);
});
