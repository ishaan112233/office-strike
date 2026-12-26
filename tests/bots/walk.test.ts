import { beforeAll, describe, expect, it } from 'vitest';
import { createPathFinder } from '../../src/bots/nav/findPath';
import { createWalkGrid } from '../../src/bots/nav/walkGrid';
import { createPlanner, createWalker } from '../../src/bots/nav/walker';
import { PLAY_MAPS } from '../../src/content/maps';
import { cargoDeck, cargoLandmarks } from '../../src/content/maps/cargoDeck';
import { createMover, type Mover } from '../../src/core/movement';
import type { Body, MapDef, Vec3 } from '../../src/core/types';
import { cmd } from '../helpers';
import { box, yard } from './helpers';

/** walks a body the way a bot does, with the game's real movement, and returns where it ends up */
function walk(map: MapDef, mover: Mover, start: Vec3, goal: Vec3, seconds = 60): Vec3 {
  const grid = createWalkGrid(map.boxes);
  const planner = createPlanner(grid, createPathFinder(grid));
  const walker = createWalker(planner);
  let body: Body = { pos: { ...start }, velY: 0, crouched: false };
  let yaw = 0;
  let jumpAt = 0;
  walker.goTo(goal);
  for (let tick = 0; tick < seconds * 60 && walker.goal(); tick++) {
    planner.run();
    const stride = walker.step({ pos: body.pos, grounded: body.grounded ?? true, climb: body.climb ?? null }, 1 / 60);
    const moving = !!(stride.x || stride.z);
    if (moving) yaw = Math.atan2(-stride.x, -stride.z);
    const jump = tick >= jumpAt && (stride.climbYaw !== null || stride.hop);
    if (jump) jumpAt = tick + 30;
    body = mover.step(body, cmd({ yaw: stride.climbYaw ?? yaw, moveZ: moving ? 1 : 0, jump }), 1 / 60);
    if (Math.hypot(body.pos.x - goal.x, body.pos.z - goal.z) < 1 && Math.abs(body.pos.y - goal.y) < 0.5) break;
  }
  return body.pos;
}
const near = (at: Vec3, goal: Vec3) => Math.hypot(at.x - goal.x, at.z - goal.z) < 1.5 && Math.abs(at.y - goal.y) < 0.5;

describe('walk map', () => {
  it('goes round a wall', async () => {
    const map = yard([box(0, 0, 0, 20, 3, 0.4)]);
    const goal = { x: 0, y: 0, z: -5 };
    expect(near(walk(map, await createMover(map), { x: 0, y: 0, z: 5 }, goal), goal)).toBe(true);
  });

  it('pulls up onto a crate and a container from it', async () => {
    const map = yard([box(0, 0, 0, 3, 1.8, 3, 'crate'), box(3, 0, 0, 3, 3.6, 3, 'container')]);
    const goal = { x: 3, y: 3.6, z: 0 };
    expect(near(walk(map, await createMover(map), { x: -8, y: 0, z: 0 }, goal), goal)).toBe(true);
  });

  it('does not lead through a rail', () => {
    // a deck you can only reach by its stairs, railed on the side facing the walker
    const grid = createWalkGrid(yard([box(0, 0, 0, 30, 1.7, 0.4, 'rail')]).boxes);
    const [a, b] = [grid.nodeAt({ x: 0, y: 0, z: 2 }), grid.nodeAt({ x: 0, y: 0, z: -2 })];
    const path = createPathFinder(grid)(a, b);
    expect(path.length).toBeGreaterThan(20); // round the end of the rail, not the 4 m through it
    expect(path.every((w) => w.move === 'walk')).toBe(true);
  });

  it.each(PLAY_MAPS.map((m) => [m.id, m] as const))('%s: finds a way between every pair of neighbouring spawns', (_id, map) => {
    const grid = createWalkGrid(map.boxes);
    const find = createPathFinder(grid);
    const lost = map.spawns.filter((spawn, i) => {
      const goal = grid.nodeAt(map.spawns[(i + 1) % map.spawns.length]!);
      return find(grid.nodeAt(spawn), goal).at(-1)?.node !== goal;
    });
    expect(lost).toEqual([]);
  });

  describe('cargo buildings and lighthouses', () => {
    let mover: Mover;
    beforeAll(async () => { mover = await createMover(cargoDeck); });
    it.each(cargoLandmarks)('$name at $x,$z: a bot gets to the top from outside', ({ floors, way }) => {
      const top = floors.at(-1)!;
      expect(near(walk(cargoDeck, mover, { x: way[0]!.x, y: 0, z: way[0]!.z }, top), top)).toBe(true);
    });
  });
});
