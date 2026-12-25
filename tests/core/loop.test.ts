import { expect, it } from 'vitest';
import { createLoop } from '../../src/core/loop';

it('runs 60 ticks for one second', () => {
  let n = 0;
  const loop = createLoop(60, () => n++);
  for (let i = 0; i < 10; i++) loop.advance(0.1);
  expect(n).toBe(60);
});
it('caps catch-up after a long pause', () => {
  expect(createLoop(60, () => {}).advance(5)).toBe(10);
});
