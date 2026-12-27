import { expect, it } from 'vitest';
import { grenades } from '../../src/content/grenades';
import { aimDir } from '../../src/core/aim';
import { createBoxIndex } from '../../src/core/boxIndex';
import { createGrenades, predictAim, predictPath } from '../../src/core/grenades';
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

it('gives an aimed throw its flight up to the first thing it touches, and where it goes off', () => {
  const def = grenades.get('frag');
  const from = { x: 0, y: 1.6, z: 0 };
  const dir = aimDir({ yaw: 0.4, pitch: 0.1 });
  const near = createBoxIndex([floor]);
  const path = predictPath(def, from, dir, near);
  const { flight, end } = predictAim(def, from, dir, near);
  expect(end).toEqual(path.at(-1));
  expect(flight).toEqual(path.slice(0, flight.length));
  expect(flight.at(-1)!.y).toBeCloseTo(0.02); // on the floor
  expect(path[flight.length]!.y).toBeGreaterThan(flight.at(-1)!.y); // the next point is the bounce back up
  // no bounce before it: it only ever pulls further down (the last step is cut short by the floor)
  for (let i = 1; i < flight.length - 2; i++) expect(flight[i]!.y - flight[i - 1]!.y).toBeGreaterThan(flight[i + 1]!.y - flight[i]!.y);
  expect(Math.hypot(end.x, end.z)).toBeGreaterThan(Math.hypot(flight.at(-1)!.x, flight.at(-1)!.z)); // it rolls on
});

it('keeps the whole flight of a throw that touches nothing', () => {
  const def = grenades.get('flash');
  const from = { x: 0, y: 1.6, z: 0 };
  const near = createBoxIndex([floor]);
  const { flight, end } = predictAim(def, from, aimDir({ yaw: 0, pitch: 1 }), near);
  expect(flight).toEqual(predictPath(def, from, aimDir({ yaw: 0, pitch: 1 }), near));
  expect(end).toEqual(flight.at(-1));
  expect(end.y).toBeGreaterThan(1);
});
