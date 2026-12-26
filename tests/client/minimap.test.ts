import { describe, expect, it } from 'vitest';
import { markAt } from '../../src/client/ui/minimap';

const me = { x: 10, z: 10, yaw: 0 };
const them = (x: number, z: number, yaw = 0) => ({ x, z, yaw });

describe('a mark on the minimap', () => {
  it('is above me when the player is ahead, to the right when they are right', () => {
    expect(markAt(me, them(10, 0), 2, 80)).toMatchObject({ dx: 0, dy: -20, off: false });
    expect(markAt(me, them(15, 10), 2, 80)).toMatchObject({ dx: 10, dy: 0, off: false });
  });
  it('turns with me', () => {
    // turned a quarter to the left, so -x is ahead
    const mark = markAt({ ...me, yaw: Math.PI / 2 }, them(0, 10), 2, 80);
    expect(mark.dx).toBeCloseTo(0);
    expect(mark.dy).toBeCloseTo(-20);
  });
  it('stays on the rim, in the right direction, when out of range', () => {
    const mark = markAt(me, them(310, -290), 2, 80);
    expect(mark.off).toBe(true);
    expect(Math.hypot(mark.dx, mark.dy)).toBeCloseTo(80);
    expect(mark.dx).toBeCloseTo(-mark.dy);
    expect(mark.dx).toBeGreaterThan(0);
  });
});

/** `turn` is clockwise from straight up on the map */
describe('the way a mark points', () => {
  it('is up for a player facing as I do, and left or right of that as they are', () => {
    expect(markAt(me, them(20, 20), 2, 80).turn).toBeCloseTo(0);
    expect(markAt(me, them(20, 20, Math.PI / 2), 2, 80).turn).toBeCloseTo(-Math.PI / 2); // their left
    expect(markAt(me, them(20, 20, -Math.PI / 2), 2, 80).turn).toBeCloseTo(Math.PI / 2);
  });
  it('takes my own turning into account', () => {
    expect(markAt({ ...me, yaw: 1 }, them(20, 20, 1), 2, 80).turn).toBeCloseTo(0);
    expect(markAt({ ...me, yaw: 1 }, them(20, 20), 2, 80).turn).toBeCloseTo(1);
  });
  it('is their facing on the rim too, wherever on the rim they are', () => {
    expect(markAt(me, them(310, -290, -Math.PI / 2), 2, 80).turn).toBeCloseTo(Math.PI / 2);
    expect(markAt(me, them(-300, 10, -Math.PI / 2), 2, 80).turn).toBeCloseTo(Math.PI / 2);
  });
});
