import { expect, it } from 'vitest';
import { findLedge } from '../../src/core/climb';
import { maps } from '../../src/content/maps';
import { PLAYER_RADIUS, MAX_PLAYERS } from '../../src/core/constants';
import { cargoDeck } from '../../src/content/maps/cargoDeck';
import { createMover } from '../../src/core/movement';
import { cmd } from '../helpers';

it('has a spawn for every player, none inside an object', () => {
  expect(cargoDeck.spawns.length).toBeGreaterThanOrEqual(MAX_PLAYERS);
  for (const s of cargoDeck.spawns) {
    const inside = cargoDeck.boxes.filter(
      (b) => b.kind !== 'deck' && b.center.y - b.size.y / 2 < 1.8 &&
        Math.abs(s.x - b.center.x) < b.size.x / 2 + PLAYER_RADIUS && Math.abs(s.z - b.center.z) < b.size.z / 2 + PLAYER_RADIUS,
    );
    expect(inside, JSON.stringify(s)).toEqual([]);
  }
});
it('lets a player walk up the stairs onto a container', async () => {
  const mover = await createMover(cargoDeck);
  const top = cargoDeck.boxes.filter((b) => b.kind === 'stairs').find((b) => b.size.y > 2.5)!;
  let body = { pos: { x: top.center.x - 5.5, y: 0, z: top.center.z }, velY: 0, crouched: false };
  for (let i = 0; i < 180; i++) body = mover.step(body, cmd({ moveZ: 1, yaw: -Math.PI / 2 }), 1 / 60);
  expect(body.pos.y).toBeGreaterThan(2.4);
});
it('is registered', () => {
  expect(maps.get('cargo-deck')).toBe(cargoDeck);
});
it('gives many containers a crate step, so players can get on top', () => {
  const tops = cargoDeck.boxes.filter((b) => b.kind === 'container' && b.center.y < 2.6);
  const steps = cargoDeck.boxes.filter((b) => b.kind === 'crate' && b.size.y === 1.2 && b.center.y < 1.2);
  const reachable = steps.filter((c) =>
    [0, Math.PI / 2, Math.PI, -Math.PI / 2].some((yaw) => {
      const up = findLedge({ x: c.center.x, y: 1.2, z: c.center.z }, yaw, cargoDeck.boxes);
      return up && Math.abs(up.y - 2.6) < 0.01;
    }),
  );
  expect(tops.length).toBeGreaterThan(50);
  expect(reachable.length).toBeGreaterThan(40);
});
