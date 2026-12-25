import { beforeAll, describe, expect, it } from 'vitest';
import { createMover, type Mover } from '../../src/core/movement';
import type { Body, InputCmd, MapDef } from '../../src/core/types';
import { cmd, flatMap } from '../helpers';

let mover: Mover;
beforeAll(async () => { mover = await createMover(flatMap); });

const run = (m: Mover, c: InputCmd, from: Body = { pos: { x: 0, y: 0, z: 0 }, velY: 0, crouched: false }) => {
  let b = from;
  for (let i = 0; i < 60; i++) b = m.step(b, c, 1 / 60);
  return b;
};

describe('movement', () => {
  it.each([
    ['walk', {}, 3],
    ['sprint', { sprint: true }, 6],
    ['crouch', { crouch: true }, 1.5],
  ])('%s speed', (_n, extra, metres) => {
    expect(-run(mover, cmd({ moveZ: 1, ...extra })).pos.z).toBeCloseTo(metres, 1);
  });
  it('does not sprint backwards', () => {
    expect(run(mover, cmd({ moveZ: -1, sprint: true })).pos.z).toBeCloseTo(3, 1);
  });
  it('is not faster on the diagonal', () => {
    const p = run(mover, cmd({ moveZ: 1, moveX: 1 })).pos;
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(3, 1);
  });
  it('lands on the floor and stays', () => {
    const b = run(mover, cmd({}), { pos: { x: 0, y: 3, z: 0 }, velY: 0, crouched: false });
    expect(b.pos.y).toBeGreaterThan(-0.05);
    expect(b.pos.y).toBeLessThan(0.1);
  });
  it('is stopped by a wall', async () => {
    const walled: MapDef = { ...flatMap, boxes: [...flatMap.boxes, { center: { x: 0, y: 1.5, z: -2 }, size: { x: 4, y: 3, z: 0.5 } }] };
    const b = run(await createMover(walled), cmd({ moveZ: 1 }));
    expect(b.pos.z).toBeGreaterThan(-1.5);
  });
});
