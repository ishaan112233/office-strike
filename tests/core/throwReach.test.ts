import { describe, expect, it } from 'vitest';
import { grenades } from '../../src/content/grenades';
import { throwables } from '../../src/content/throwables';
import { aimDir } from '../../src/core/aim';
import { createBoxIndex } from '../../src/core/boxIndex';
import { bodyPoints, predictPath } from '../../src/core/grenades';
import { predictThrow } from '../../src/core/throwables';
import type { Vec3 } from '../../src/core/types';
import { flatMap } from '../helpers';

const near = createBoxIndex(flatMap.boxes);
const eye = bodyPoints({ x: 0, y: 0, z: 0 }, false).eye;
const out = (p: Vec3) => Math.hypot(p.x, p.z);
/** the farthest a standing player can get a throw on open ground, over every angle */
const reach = (fly: (dir: Vec3) => Vec3[]) =>
  Math.max(...Array.from({ length: 301 }, (_, i) => out(fly(aimDir({ yaw: 0, pitch: -0.2 + i * 0.005 })).at(-1)!)));

// measured before throws were made longer and faster: frag 34.5 m, flash 27 m, thrown items 30.8 m,
// and either grenade took 1.23 s to get 20 m out
describe('how far and how fast things are thrown', () => {
  it.each([['frag', 34.5], ['flash', 27]] as const)('the %s grenade reaches half as far again', (id, before) => {
    const far = reach((dir) => predictPath(grenades.get(id), eye, dir, near));
    expect(far / before).toBeGreaterThan(1.47);
    expect(far / before).toBeLessThan(1.53);
  });

  it('thrown items reach half as far again', () => {
    for (const item of throwables.all()) {
      const far = reach((dir) => predictThrow(item, eye, dir, near));
      expect(far / 30.8).toBeGreaterThan(1.47);
      expect(far / 30.8).toBeLessThan(1.53);
    }
  });

  it('everything leaves the hand 40% faster', () => {
    for (const thing of [...grenades.all(), ...throwables.all()]) expect(thing.throwSpeed).toBeCloseTo(17 * 1.4);
  });

  it('a grenade is 20 m out in under a second', () => {
    const path = predictPath(grenades.get('frag'), eye, aimDir({ yaw: 0, pitch: 0.3 }), near);
    expect(path.findIndex((p) => out(p) >= 20) / 60).toBeLessThan(1.23 / 1.3);
  });
});
