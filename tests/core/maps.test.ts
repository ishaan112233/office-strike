import { expect, it } from 'vitest';
import { PLAY_MAPS } from '../../src/content/maps';
import { constructionSite } from '../../src/content/maps/constructionSite';
import { overgrownCity } from '../../src/content/maps/overgrownCity';
import type { Body } from '../../src/core/types';
import { findLedge } from '../../src/core/climb';
import { maps } from '../../src/content/maps';
import { PLAYER_RADIUS, MAX_PLAYERS } from '../../src/core/constants';
import { cargoDeck } from '../../src/content/maps/cargoDeck';
import { createMover } from '../../src/core/movement';
import { cmd } from '../helpers';
import { canReach } from '../reach';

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
  expect(reachable.length).toBeGreaterThan(30);
});
it('lets a player climb from the deck onto every upper container', () => {
  const upper = cargoDeck.boxes.filter((b) => b.kind === 'container' && b.center.y > 2.6);
  expect(upper.length).toBeGreaterThan(10);
  const stuck = upper.filter((b) => !canReach(cargoDeck.boxes, { x: b.center.x, y: b.center.y + b.size.y / 2, z: b.center.z }));
  expect(stuck.map((b) => b.center)).toEqual([]);
});
it('keeps the bins on the cargo deck, without the standing pipe parts', () => {
  const models = (cargoDeck.props ?? []).map((p) => p.model);
  expect(models).toContain('dumpster');
  expect(models).not.toContain('pipes');
});
it.each([['cargo-deck', cargoDeck, 240], ['construction-site', constructionSite, 270], ['overgrown-city', overgrownCity, 270]] as const)('%s: 25%% shorter on each side', (_id, map, side) => {
  expect([map.boxes[0]!.size.x, map.boxes[0]!.size.z]).toEqual([side, side]);
});
it.each(PLAY_MAPS.map((m) => [m.id, m] as const))('%s: two spawns per player on open ground, and drawable size', (_id, map) => {
  expect(map.spawns.length).toBeGreaterThanOrEqual(MAX_PLAYERS * 2);
  for (const s of map.spawns) {
    const inside = map.boxes.filter(
      (b) => b.center.y + b.size.y / 2 > 0.1 && b.center.y - b.size.y / 2 < 1.8 &&
        Math.abs(s.x - b.center.x) < b.size.x / 2 + PLAYER_RADIUS && Math.abs(s.z - b.center.z) < b.size.z / 2 + PLAYER_RADIUS,
    );
    expect(inside, JSON.stringify(s)).toEqual([]);
  }
  expect(map.boxes.length).toBeLessThan(6000);
});
it.each([['construction', constructionSite], ['city', overgrownCity]] as const)('lets a player walk up stairs in the %s map', async (_n, map) => {
  const mover = await createMover(map);
  const flights = map.boxes.filter((b) => b.kind === 'stairs' && b.size.y > 3);
  expect(flights.length).toBeGreaterThan(3);
  const top = flights[0]!;
  let body: Body = { pos: { x: top.center.x - 6, y: 0, z: top.center.z }, velY: 0, crouched: false };
  let highest = 0; // an unfinished floor may end without a wall, so they can walk off again
  for (let i = 0; i < 200; i++) {
    body = mover.step(body, cmd({ moveZ: 1, yaw: -Math.PI / 2 }), 1 / 60);
    highest = Math.max(highest, body.pos.y);
  }
  expect(highest).toBeGreaterThan(3);
});
it('lets a player reach the top floor of a construction site building', async () => {
  const mover = await createMover(constructionSite);
  // the second flight stands on the first floor
  const upper = constructionSite.boxes.find((b) => b.kind === 'stairs' && b.center.y - b.size.y / 2 > 3 && b.size.y > 3)!;
  let body: Body = { pos: { x: upper.center.x - 6, y: 3.2, z: upper.center.z }, velY: 0, crouched: false };
  let highest = 0;
  for (let i = 0; i < 200; i++) {
    body = mover.step(body, cmd({ moveZ: 1, yaw: -Math.PI / 2 }), 1 / 60);
    highest = Math.max(highest, body.pos.y);
  }
  expect(highest).toBeGreaterThan(6.2);
});
it.each(PLAY_MAPS.map((m) => [m.id, m] as const))('%s: no object sticks through the outer wall', (_id, map) => {
  const half = map.boxes[0]!.size.x / 2;
  for (const p of map.props ?? []) expect(Math.max(Math.abs(p.pos.x), Math.abs(p.pos.z))).toBeLessThanOrEqual(half - 4);
});

it.each(PLAY_MAPS.map((m) => [m.id, m] as const))('%s: sprinting still climbs every full flight of stairs from the ground', async (_id, map) => {
  const mover = await createMover(map);
  // the last (tallest) step of each flight that starts on the ground; flights climb towards +x
  const tops = map.boxes.filter((b) => b.kind === 'stairs' && b.size.y > 2.5 && b.center.y - b.size.y / 2 < 0.1);
  expect(tops.length).toBeGreaterThan(3);
  const stuck = tops.filter((top) => {
    let body: Body = { pos: { x: top.center.x - 6, y: 0, z: top.center.z }, velY: 0, crouched: false };
    let highest = 0;
    for (let i = 0; i < 200; i++) {
      body = mover.step(body, cmd({ moveZ: 1, sprint: true, yaw: -Math.PI / 2 }), 1 / 60);
      highest = Math.max(highest, body.pos.y);
    }
    return highest < top.size.y - 0.4;
  });
  expect(stuck.length / tops.length).toBeLessThan(0.15); // a few starts are blocked by freight or a wall
});

it.each(PLAY_MAPS.map((m) => [m.id, m] as const))('%s: every spawn can be walked to from every other', (_id, map) => {
  const half = map.boxes[0]!.size.x / 2;
  const cell = 0.5;
  const n = Math.ceil((half * 2) / cell);
  const blocked = new Uint8Array(n * n);
  const first = (v: number) => Math.max(0, Math.ceil((v + half) / cell - 0.5));
  const last = (v: number) => Math.min(n - 1, Math.floor((v + half) / cell - 0.5));
  for (const b of map.boxes) {
    if (b.center.y + b.size.y / 2 <= 0.35 || b.center.y - b.size.y / 2 >= 1.8) continue; // stepped over, or overhead
    for (let x = first(b.center.x - b.size.x / 2 - PLAYER_RADIUS); x <= last(b.center.x + b.size.x / 2 + PLAYER_RADIUS); x++) {
      for (let z = first(b.center.z - b.size.z / 2 - PLAYER_RADIUS); z <= last(b.center.z + b.size.z / 2 + PLAYER_RADIUS); z++) blocked[x * n + z] = 1;
    }
  }
  const at = (s: { x: number; z: number }) => Math.floor((s.x + half) / cell) * n + Math.floor((s.z + half) / cell);
  const seen = new Uint8Array(n * n);
  const queue = [at(map.spawns[0]!)];
  seen[queue[0]!] = 1;
  for (let c = queue.pop(); c !== undefined; c = queue.pop()) {
    for (const next of [c + 1, c - 1, c + n, c - n]) {
      if (next < 0 || next >= n * n || seen[next] || blocked[next]) continue;
      seen[next] = 1;
      queue.push(next);
    }
  }
  expect(map.spawns.filter((s) => !seen[at(s)])).toEqual([]);
});
