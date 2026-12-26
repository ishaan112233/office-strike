import { expect, it } from 'vitest';
import { createAim } from '../../src/client/aim';

it('aims only while the key is held', () => {
  const aim = createAim();
  aim.hold('KeyQ', true);
  expect(aim.active()).toBe(true);
  aim.hold('KeyQ', false);
  expect(aim.active()).toBe(false);
});
it('stays aimed until the key and the button are both let go', () => {
  const aim = createAim();
  aim.hold('KeyQ', true);
  aim.hold('Mouse2', true);
  aim.hold('Mouse2', false);
  expect(aim.active()).toBe(true);
  aim.hold('KeyQ', false);
  expect(aim.active()).toBe(false);
});
it('is not stuck on after the window loses focus with the key down', () => {
  const aim = createAim();
  aim.hold('KeyQ', true);
  aim.reset();
  expect(aim.active()).toBe(false);
});
