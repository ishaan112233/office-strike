import { expect, it } from 'vitest';
import { maps } from '../../src/content/maps';
import { createBoxIndex } from '../../src/core/boxIndex';
import { segmentBox } from '../../src/core/hit';

it('never misses a box that the full list would hit', () => {
  const boxes = maps.get('overgrown-city').boxes;
  const near = createBoxIndex(boxes);
  for (let i = 0; i < 300; i++) {
    const from = { x: Math.sin(i) * 170, y: 1.5, z: Math.cos(i * 1.7) * 170 };
    const to = { x: from.x + Math.sin(i * 3) * 15, y: 1, z: from.z + Math.cos(i * 3) * 15 };
    const hits = (list: typeof boxes) => list.filter((b) => segmentBox(from, to, b) !== null).length;
    expect(hits(near(from, to))).toBe(hits(boxes));
  }
});
