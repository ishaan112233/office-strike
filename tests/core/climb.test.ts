import { beforeAll, describe, expect, it } from 'vitest';
import { createMover, type Mover } from '../../src/core/movement';
import type { Body, Box, InputCmd, MapDef } from '../../src/core/types';
import { cmd, flatMap } from '../helpers';

/** a box in front of the player (towards -z) with its near face 0.8 m away */
const block = (height: number, kind = 'crate'): Box => ({ kind, center: { x: 0, y: height / 2, z: -1.8 }, size: { x: 2, y: height, z: 2 } });
const withBoxes = (...boxes: Box[]): MapDef => ({ ...flatMap, id: 'm', boxes: [...flatMap.boxes, ...boxes] });
const stand = (): Body => ({ pos: { x: 0, y: 0, z: 0 }, velY: 0, crouched: false });
const run = (m: Mover, ticks: number, input: Partial<InputCmd>, from: Body) => {
  let b = from;
  let top = b.pos.y;
  for (let i = 0; i < ticks; i++) {
    b = m.step(b, cmd({ ...input, jump: i === 0 && !!input.jump }), 1 / 60);
    top = Math.max(top, b.pos.y);
  }
  return { body: b, top };
};

let flat: Mover;
beforeAll(async () => { flat = await createMover(flatMap); });

describe('jumping', () => {
  it('leaves the ground by about a metre and lands again', () => {
    const { body, top } = run(flat, 90, { jump: true }, stand());
    expect(top).toBeGreaterThan(0.9);
    expect(top).toBeLessThan(1.2);
    expect(body.pos.y).toBeLessThan(0.1);
    expect(body.grounded).toBe(true);
  });
  it('cannot jump again in mid air', () => {
    const up = run(flat, 15, { jump: true }, stand()).body;
    const again = run(flat, 60, { jump: true }, up);
    expect(again.top).toBeLessThan(1.2);
  });
});

describe('climbing', () => {
  it.each([['a crate', 1.2], ['a big crate', 1.8]])('gets on top of %s', async (_n, height) => {
    const mover = await createMover(withBoxes(block(height)));
    const { body } = run(mover, 90, { jump: true }, stand());
    expect(body.pos.y).toBeCloseTo(height, 1);
    expect(body.pos.z).toBeLessThan(-0.8);
  });
  it('takes a moment, during which the body rises', async () => {
    const mover = await createMover(withBoxes(block(1.8)));
    const half = run(mover, 15, { jump: true }, stand()).body;
    expect(half.climb).toBeTruthy();
    expect(half.pos.y).toBeGreaterThan(0.4);
    expect(half.pos.y).toBeLessThan(1.8);
  });
  it('cannot climb a container from the ground, but can from a crate beside it', async () => {
    const mover = await createMover(withBoxes(block(2.6, 'container')));
    expect(run(mover, 90, { jump: true }, stand()).body.pos.y).toBeLessThan(0.1);
    const onCrate: Body = { pos: { x: 0, y: 1.2, z: 0 }, velY: 0, crouched: false };
    const crated = await createMover(withBoxes(block(2.6, 'container'), { kind: 'crate', center: { x: 0, y: 0.6, z: 0.1 }, size: { x: 1.2, y: 1.2, z: 1.2 } }));
    expect(run(crated, 90, { jump: true }, onCrate).body.pos.y).toBeCloseTo(2.6, 1);
  });
  it('does not climb the ship rail', async () => {
    const mover = await createMover(withBoxes(block(1.6, 'rail')));
    expect(run(mover, 90, { jump: true }, stand()).body.pos.y).toBeLessThan(0.1);
  });
});
