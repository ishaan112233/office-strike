import { expect, it } from 'vitest';
import { splitByArea } from '../../src/client/scene/cells';

const item = (x: number, z: number) => ({ pos: { x, y: 0, z } });

it('groups things that are close together and keeps their order', () => {
  const list = [item(1, 1), item(100, 1), item(2, 2), item(-1, 1)];
  expect(splitByArea(list, 64)).toEqual([[list[0], list[2]], [list[1]], [list[3]]]);
});
it('loses nothing', () => {
  const list = Array.from({ length: 500 }, (_, i) => item((i * 37) % 270 - 135, (i * 53) % 270 - 135));
  expect(splitByArea(list, 64).flat()).toHaveLength(500);
});
