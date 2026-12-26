import { describe, expect, it } from 'vitest';
import { createWeaponSelect } from '../../src/client/weaponSelect';

describe('the weapon in hand', () => {
  it('starts with the chosen one, and returns to it on a new life', () => {
    const select = createWeaponSelect(3, 1);
    expect(select.slot()).toBe(1);
    select.pick(2);
    expect(select.slot()).toBe(2);
    select.reset();
    expect(select.slot()).toBe(1);
  });
  it('ignores a slot that is not carried', () => {
    const select = createWeaponSelect(3, 0);
    select.pick(3);
    select.pick(-1);
    expect(select.slot()).toBe(0);
  });
  it('moves one weapon for each swipe of the wheel, however many events it sends', () => {
    const select = createWeaponSelect(3, 0);
    for (let t = 0; t < 600; t += 16) select.scroll(40, 1000 + t);
    expect(select.slot()).toBe(1);
    select.scroll(40, 2000);
    expect(select.slot()).toBe(2);
  });
  it('wraps round at both ends', () => {
    const select = createWeaponSelect(3, 0);
    select.scroll(-1, 1000);
    expect(select.slot()).toBe(2);
    select.scroll(1, 2000);
    expect(select.slot()).toBe(0);
  });
});
