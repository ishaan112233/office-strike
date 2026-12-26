import { describe, expect, it } from 'vitest';
import { markAt } from '../../src/client/ui/minimap';

const me = { x: 10, z: 10, yaw: 0 };

describe('a mark on the minimap', () => {
  it('is above me when the player is ahead, to the right when they are right', () => {
    expect(markAt(me, { x: 10, z: 0 }, 2, 80)).toEqual({ dx: 0, dy: -20, off: false });
    expect(markAt(me, { x: 15, z: 10 }, 2, 80)).toEqual({ dx: 10, dy: 0, off: false });
  });
  it('turns with me', () => {
    // turned a quarter to the left, so -x is ahead
    const mark = markAt({ ...me, yaw: Math.PI / 2 }, { x: 0, z: 10 }, 2, 80);
    expect(mark.dx).toBeCloseTo(0);
    expect(mark.dy).toBeCloseTo(-20);
  });
  it('stays on the rim, in the right direction, when out of range', () => {
    const mark = markAt(me, { x: 310, z: -290 }, 2, 80);
    expect(mark.off).toBe(true);
    expect(Math.hypot(mark.dx, mark.dy)).toBeCloseTo(80);
    expect(mark.dx).toBeCloseTo(-mark.dy);
    expect(mark.dx).toBeGreaterThan(0);
  });
});
