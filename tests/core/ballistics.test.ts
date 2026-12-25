import { expect, it } from 'vitest';
import { stepBullet } from '../../src/core/ballistics';

const flyTo = (dragK: number) => {
  let b = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: -880 } };
  let t = 0;
  const dt = 1 / 6000;
  while (-b.pos.z < 300) { b = stepBullet(b, dragK, dt); t += dt; }
  return { drop: -b.pos.y, t };
};

it('drops 0.57 m at 300 m without drag', () => {
  expect(Math.abs(flyTo(0).drop - 0.57)).toBeLessThan(0.05);
});
it('takes longer with drag', () => {
  expect(flyTo(0.0008).t).toBeGreaterThan(flyTo(0).t);
});
