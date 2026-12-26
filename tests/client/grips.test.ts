import { describe, expect, it } from 'vitest';
import { sampleHand, type HandValues } from '../../src/client/scene/reload/timeline';
import { gripFor } from '../../src/content/grips';
import type { HandKey } from '../../src/content/reloads/types';
import { weapons } from '../../src/content/weapons';

const held = [...weapons.all().map((w) => w.id), 'frag', 'flash'];

describe('grips', () => {
  it('gives every gun and grenade its own hold', () => {
    expect(new Set(held.map(gripFor)).size).toBe(held.length);
  });
  it('holds the pistol and the grenades in the right hand only', () => {
    for (const id of ['pistol', 'frag', 'flash']) expect(gripFor(id).left).toBeUndefined();
  });
  it('sets the second hand of a long gun from where the gun is supported', () => {
    for (const id of ['rifle', 'sniper']) expect(gripFor(id).left?.atSupport).toBe(true);
  });
});

describe('a hand in a reload', () => {
  const rest: HandValues = { wrist: [0, 0, 0], fingers: [0, 0, -1], palm: [1, 0, 0], curl: 0.5, extra: [0.4] };
  const keys: HandKey[] = [{ at: 0 }, { at: 0.5, wrist: [0, -1, 0], curl: 1 }, { at: 1 }];
  const at = (t: number) => sampleHand(keys, t, rest, () => [0, 0, 0]);

  it('is set on the gun finger by finger at both ends', () => {
    for (const t of [0, 1]) expect(at(t)).toMatchObject({ held: 1, extra: [0.4] });
  });
  it('lets go of that shape while it is away, a little at a time', () => {
    expect(at(0.5)).toMatchObject({ held: 0, extra: [0] });
    expect(at(0.25).held).toBeCloseTo(0.5);
    expect(at(0.25).extra![0]).toBeCloseTo(0.2);
  });
});
