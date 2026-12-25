import { expect, it } from 'vitest';
import { grenades } from '../../src/content/grenades';
import { aimDir } from '../../src/core/aim';
import { createBoxIndex } from '../../src/core/boxIndex';
import { createGrenades, predictPath } from '../../src/core/grenades';
import type { Box } from '../../src/core/types';

const floor: Box = { center: { x: 0, y: -0.5, z: 0 }, size: { x: 200, y: 1, z: 200 } };

it('shows the same landing place that the thrown grenade reaches', () => {
  const def = grenades.get('frag');
  const from = { x: 0, y: 1.6, z: 0 };
  const dir = aimDir({ yaw: 0.4, pitch: 0.3 });
  const path = predictPath(def, from, dir, createBoxIndex([floor]));
  const real = createGrenades([floor]);
  real.throw('a', def, from, dir);
  let burst: { pos: { x: number; z: number } } | undefined;
  for (let i = 0; i < 600 && !burst; i++) burst = real.tick(1 / 60)[0];
  expect(path.at(-1)!.x).toBeCloseTo(burst!.pos.x, 3);
  expect(path.at(-1)!.z).toBeCloseTo(burst!.pos.z, 3);
});
