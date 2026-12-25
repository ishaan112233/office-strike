import { expect, it } from 'vitest';
import { pickSpawn } from '../../src/core/spawn';

const spawns = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -20 }, { x: 0, y: 0, z: 300 }];

it('picks the spawn farthest from the nearest enemy', () => {
  expect(pickSpawn(spawns, [{ x: 0, y: 0, z: -5 }]).z).toBe(300);
});
it('uses the first spawn when nobody is there', () => {
  expect(pickSpawn(spawns, [], () => 0).z).toBe(0);
});
