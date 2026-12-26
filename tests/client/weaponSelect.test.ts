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
  /** feeds wheel events one frame apart, as a trackpad does; returns when the last one arrived */
  const swipe = (select: ReturnType<typeof createWeaponSelect>, from: number, deltas: number[]) => {
    deltas.forEach((delta, i) => select.scroll(0, delta, from + i * 16));
    return from + (deltas.length - 1) * 16;
  };
  const SWIPE = [2, 6, 14, 30, 42, 36, 28, 22, 16, 12, 9, 7, 5, 4, 3, 2];

  it('moves one weapon for each swipe, however long it glides', () => {
    const select = createWeaponSelect(3, 0);
    swipe(select, 1000, SWIPE);
    expect(select.slot()).toBe(1);
    swipe(select, 2000, SWIPE);
    expect(select.slot()).toBe(2);
  });
  it('counts a new swipe made while the last one is still gliding', () => {
    const select = createWeaponSelect(3, 0);
    const end = swipe(select, 1000, SWIPE.slice(0, 11));
    swipe(select, end + 16, SWIPE);
    expect(select.slot()).toBe(2);
  });
  it('does not read an uneven glide as a second swipe', () => {
    const select = createWeaponSelect(3, 0);
    swipe(select, 1000, [20, 42, 30, 20, 14, 10, 19, 8, 12, 6]);
    expect(select.slot()).toBe(1);
  });
  it('counts a swipe back at once', () => {
    const select = createWeaponSelect(3, 0);
    const end = swipe(select, 1000, SWIPE.slice(0, 8));
    swipe(select, end + 16, SWIPE.map((d) => -d));
    expect(select.slot()).toBe(0);
  });
  it('cycles on a sideways swipe too', () => {
    const select = createWeaponSelect(3, 0);
    select.scroll(40, 3, 1000);
    expect(select.slot()).toBe(1);
  });
  it('ignores a light brush of the trackpad', () => {
    const select = createWeaponSelect(3, 0);
    swipe(select, 1000, [1, 2, 3, 2, 1]);
    expect(select.slot()).toBe(0);
  });
  it('wraps round at both ends', () => {
    const select = createWeaponSelect(3, 0);
    select.scroll(0, -100, 1000);
    expect(select.slot()).toBe(2);
    select.scroll(0, 100, 2000);
    expect(select.slot()).toBe(0);
  });
});

describe('a hand with nothing in it', () => {
  const setup = () => {
    let grenades = 1;
    const select = createWeaponSelect(4, 0, (slot) => slot !== 3 || grenades > 0);
    return { select, empty: () => { grenades = 0; } };
  };
  it('is stepped over by a swipe, and cannot be picked', () => {
    const { select, empty } = setup();
    empty();
    select.pick(3);
    expect(select.slot()).toBe(0);
    select.scroll(0, -100, 1000);
    expect(select.slot()).toBe(2);
    select.scroll(0, 100, 2000);
    expect(select.slot()).toBe(0);
  });
  it('gives back what was held before', () => {
    const { select, empty } = setup();
    select.pick(2);
    select.pick(3);
    empty();
    select.back();
    expect(select.slot()).toBe(2);
  });
});
