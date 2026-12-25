import { expect, it, vi } from 'vitest';
import { interpolate, lerpAngle } from '../../src/client/interpolation';
import { reconcile } from '../../src/client/prediction';
import type { Mover } from '../../src/core/movement';
import type { Snapshot } from '../../src/core/types';
import { cmd } from '../helpers';

const body = { pos: { x: 0, y: 0, z: 0 }, velY: 0, crouched: false };

it('replays only inputs newer than the host has seen', () => {
  const step = vi.fn<Mover['step']>((b) => ({ ...b, pos: { ...b.pos, z: b.pos.z - 1 } }));
  const result = reconcile(body, 2, [cmd({ seq: 1 }), cmd({ seq: 2 }), cmd({ seq: 3 }), cmd({ seq: 4 })], { step }, 1 / 60);
  expect(step).toHaveBeenCalledTimes(2);
  expect(result.pos.z).toBe(-2);
});
it('turns the short way around', () => {
  expect(Math.abs(lerpAngle(3.1, -3.1, 0.5))).toBeCloseTo(Math.PI, 2);
});
it('blends players between two snapshots', () => {
  const snap = (timeMs: number, x: number) =>
    ({ timeMs, remainingSec: 0, players: [{ id: 'a', pos: { x, y: 0, z: 0 }, yaw: 0 }] }) as unknown as Snapshot;
  expect(interpolate([snap(0, 0), snap(100, 10)], 25)[0]!.pos.x).toBeCloseTo(2.5);
  expect(interpolate([snap(0, 0), snap(100, 10)], 500)[0]!.pos.x).toBe(10);
});
