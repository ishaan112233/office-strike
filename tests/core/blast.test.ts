import { describe, expect, it } from 'vitest';
import { flash } from '../../src/content/grenades/flash';
import { frag } from '../../src/content/grenades/frag';
import type { BurstContext } from '../../src/core/grenades';

/** one player standing `metres` from a grenade going off, looking at it, with nothing in between */
function burstAt(def: typeof frag, metres: number) {
  const hurt: number[] = [];
  const blind: number[] = [];
  const point = { x: 0, y: 1, z: -metres };
  const context: BurstContext = {
    pos: { x: 0, y: 1, z: 0 },
    players: [{ id: 'a', feet: { ...point, y: 0 }, eye: point, chest: point, yaw: Math.PI, pitch: 0 }],
    clear: () => true,
    damage: (_id, amount) => hurt.push(amount),
    flash: (_id, seconds) => blind.push(seconds),
  };
  def.burst(context);
  return { hurt, blind };
}

describe('blast reach (50% wider than the first version: 7 m and 25 m)', () => {
  it('a damage grenade hurts out to 10.5 m', () => {
    expect(burstAt(frag, 5).hurt).toEqual([58]);
    expect(burstAt(frag, 10).hurt).toHaveLength(1);
    expect(burstAt(frag, 11).hurt).toEqual([]);
  });
  it('a flash blinds out to 37.5 m', () => {
    expect(burstAt(flash, 30).blind).toHaveLength(1);
    expect(burstAt(flash, 38).blind).toEqual([]);
  });
});
