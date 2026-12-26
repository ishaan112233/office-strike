import { beforeAll, expect, it } from 'vitest';
import { grenades } from '../../src/content/grenades';
import { throwables } from '../../src/content/throwables';
import { weapons } from '../../src/content/weapons';
import { createMatch } from '../../src/core/match';
import { createMover, type Mover } from '../../src/core/movement';
import { kdRatio, rank } from '../../src/core/ranking';
import { pickSpawn } from '../../src/core/spawn';
import { flatMap } from '../helpers';

let mover: Mover;
beforeAll(async () => { mover = await createMover(flatMap); });
const p = (name: string, kills: number, deaths: number) => ({ name, kills, deaths });

const names = (players: ReturnType<typeof p>[]) => rank(players).map((x) => x.name);

it('ranks by kills per death, not by most kills', () => {
  expect(names([p('busy', 10, 10), p('new', 0, 0), p('careful', 4, 1)])).toEqual(['careful', 'busy', 'new']);
});
it('counts no deaths as one death', () => {
  expect([kdRatio(p('a', 5, 0)), kdRatio(p('b', 3, 2)), kdRatio(p('c', 0, 0))]).toEqual([5, 1.5, 0]);
});
it('lets more kills win an equal ratio, then fewer deaths', () => {
  expect(names([p('a', 2, 1), p('b', 4, 2), p('c', 1, 1), p('d', 1, 0)])).toEqual(['b', 'a', 'd', 'c']);
});
it('gives equal records the same place', () => {
  expect(rank([p('a', 2, 1), p('b', 2, 1), p('c', 0, 3)]).map((x) => x.place)).toEqual([1, 1, 3]);
});
it('picks a random spawn among those with no enemy close', () => {
  const spawns = [{ x: 0, y: 0, z: 0 }, { x: 100, y: 0, z: 0 }, { x: -100, y: 0, z: 0 }];
  const enemy = [{ x: 3, y: 0, z: 0 }];
  expect(pickSpawn(spawns, enemy, () => 0).x).toBe(100);
  expect(pickSpawn(spawns, enemy, () => 0.99).x).toBe(-100);
});
it('falls back to the farthest spawn when every spawn has an enemy close', () => {
  const spawns = [{ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }];
  expect(pickSpawn(spawns, [{ x: 0, y: 0, z: 0 }], () => 0).x).toBe(10);
});
it('ends after the chosen number of minutes', () => {
  const match = createMatch({ map: flatMap, mover, weapons, grenades, throwables, durationSec: 300 });
  match.addPlayer('a', 'A');
  expect(match.snapshot().remainingSec).toBe(300);
  const events = [];
  for (let i = 0; i < 300 * 60; i++) events.push(...match.tick(1 / 60));
  expect(events.at(-1)).toEqual({ type: 'matchEnd' });
  expect(match.snapshot().remainingSec).toBe(0);
});
