import { expect, it } from 'vitest';
import { createFrameGate } from '../../src/client/frameGate';

/** how many of one second's screen refreshes are drawn */
function drawn(refreshHz: number, fps: number, jitterMs = 0): number {
  const due = createFrameGate();
  let count = 0;
  for (let i = 0; i < refreshHz; i++) if (due((i * 1000) / refreshHz + (i % 2 ? jitterMs : 0), fps)) count++;
  return count;
}

it('draws every refresh with no limit', () => {
  expect(drawn(120, 0)).toBe(120);
});
it.each([[120, 60], [60, 60], [144, 60], [120, 30], [60, 30]])('on a %i Hz screen a limit of %i holds', (hz, fps) => {
  expect(Math.abs(drawn(hz, fps) - fps)).toBeLessThanOrEqual(2);
});
it('is not thrown off by refreshes that come a little early or late', () => {
  expect(drawn(60, 60, 2)).toBe(60);
  expect(drawn(120, 60, 2)).toBe(60);
});
it('starts again after a long pause instead of catching up', () => {
  const due = createFrameGate();
  due(0, 30);
  expect([due(5000, 30), due(5008, 30), due(5016, 30)]).toEqual([true, false, false]);
});
