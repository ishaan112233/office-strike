import { expect, it } from 'vitest';
import { createAim } from '../../src/client/aim';

it('toggles the scope with the key and holds it with the right button', () => {
  const aim = createAim();
  aim.toggle();
  expect(aim.active()).toBe(true);
  aim.toggle();
  expect(aim.active()).toBe(false);
  aim.hold(true);
  expect(aim.active()).toBe(true);
  aim.hold(false);
  expect(aim.active()).toBe(false);
});
it('leaves the scope on the key even when it was opened with the key and the button was tapped', () => {
  const aim = createAim();
  aim.toggle();
  aim.hold(true);
  aim.hold(false);
  expect(aim.active()).toBe(true);
  aim.reset();
  expect(aim.active()).toBe(false);
});
