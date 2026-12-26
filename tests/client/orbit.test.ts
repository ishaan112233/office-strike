import { describe, expect, it } from 'vitest';
import { findOrbit, type Orbit } from '../../src/client/preview/orbit';
import { PLAY_MAPS } from '../../src/content/maps';
import type { Box } from '../../src/core/types';

/** walks the whole ring, without using the sums under test */
function hit(boxes: Box[], { radius, height }: Orbit): Box | undefined {
  for (let i = 0; i < 3600; i++) {
    const a = (i / 3600) * Math.PI * 2;
    const [x, z] = [Math.sin(a) * radius, Math.cos(a) * radius];
    const found = boxes.find((b) =>
      Math.abs(x - b.center.x) < b.size.x / 2 + 0.5 && Math.abs(height - b.center.y) < b.size.y / 2 + 0.5 && Math.abs(z - b.center.z) < b.size.z / 2 + 0.5);
    if (found) return found;
  }
  return undefined;
}
const box = (x: number, z: number, w: number, h: number): Box => ({ center: { x, y: h / 2, z }, size: { x: w, y: h, z: w } });

describe('menu camera', () => {
  it.each(PLAY_MAPS.map((m) => [m.id, m] as const))('flies round %s without going into anything', (_, map) => {
    expect(hit(map.boxes, findOrbit(map.boxes))).toBeUndefined();
  });

  it('keeps the usual ring on a low map', () => {
    expect(findOrbit([box(0, 62, 4, 3)])).toEqual({ radius: 62, height: 17 });
  });

  it('moves the ring off a mast standing on it', () => {
    const mast = [box(0, 62, 2, 34)];
    const orbit = findOrbit(mast);
    expect(orbit.radius).not.toBe(62);
    expect(hit(mast, orbit)).toBeUndefined();
  });

  it('climbs above a map with no free ring', () => {
    const towers = [box(0, 0, 200, 60)];
    expect(findOrbit(towers).height).toBeGreaterThan(60);
  });
});
