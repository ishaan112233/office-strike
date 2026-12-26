import { describe, expect, it } from 'vitest';
import { cargoDeck, cargoLandmarks } from '../../src/content/maps/cargoDeck';
import { createMover } from '../../src/core/movement';
import type { Body } from '../../src/core/types';
import { cmd } from '../helpers';
import { canReach } from '../reach';

describe('cargo yard buildings and lighthouses', () => {
  it('has three different buildings and two lighthouses', () => {
    expect(cargoLandmarks.map((l) => l.name).sort()).toEqual(['customs block', 'lighthouse', 'lighthouse', 'port office', 'warehouse']);
  });

  it('spreads them out, away from the centre lane', () => {
    for (const a of cargoLandmarks) {
      expect(Math.abs(a.x)).toBeGreaterThan(30);
      for (const b of cargoLandmarks) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(40);
    }
  });

  it.each(cargoLandmarks)('$name at $x,$z: a player can walk in and reach every floor', ({ floors }) => {
    expect(floors.length).toBeGreaterThanOrEqual(2);
    for (const spot of floors) expect(canReach(cargoDeck.boxes, spot, 14), JSON.stringify(spot)).toBe(true);
  });

  // the real movement, because it also bumps heads and catches on corners
  it.each(cargoLandmarks)('$name at $x,$z: the stairs can be walked to the highest level', async ({ floors, way }) => {
    const mover = await createMover(cargoDeck);
    let body: Body = { pos: { x: way[0]!.x, y: 0, z: way[0]!.z }, velY: 0, crouched: false };
    for (const { x, z } of way.slice(1)) {
      for (let i = 0; i < 600 && Math.hypot(x - body.pos.x, z - body.pos.z) > 0.15; i++) {
        body = mover.step(body, cmd({ moveZ: 1, yaw: Math.atan2(body.pos.x - x, body.pos.z - z) }), 1 / 120);
      }
    }
    expect(body.pos.y).toBeCloseTo(floors.at(-1)!.y, 1);
  });

  it('gives each lighthouse an open top, higher than the container stacks', () => {
    for (const { floors } of cargoLandmarks.filter((l) => l.name === 'lighthouse')) {
      const top = floors.at(-1)!;
      expect(top.y).toBeGreaterThan(5.2);
      const above = cargoDeck.boxes.filter(
        (b) => b.center.y - b.size.y / 2 > top.y && b.center.y - b.size.y / 2 < top.y + 2.5 && Math.abs(b.center.x - top.x) < b.size.x / 2 && Math.abs(b.center.z - top.z) < b.size.z / 2,
      );
      expect(above).toEqual([]);
    }
  });
});
