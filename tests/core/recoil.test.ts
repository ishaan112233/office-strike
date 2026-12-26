import { describe, expect, it } from 'vitest';
import { weapons } from '../../src/content/weapons';
import { AIMED_RECOIL } from '../../src/content/weapons/handling';
import { createRecoil } from '../../src/core/recoil';
import type { RecoilDef } from '../../src/core/types';

const gun: RecoilDef = { pattern: [[1, 0], [2, 1], [3, -1]], repeatFrom: 1, vary: 0, holdSec: 0.1, recoverRate: 10, resetSec: 0.5 };
const deg = (radians: number) => (radians * 180) / Math.PI;
/** plays out one kick without letting the view settle */
const fire = (recoil: ReturnType<typeof createRecoil>, scale = 1, def = gun) => {
  recoil.kick(def, scale);
  recoil.step(0.09);
};

describe('recoil', () => {
  it('climbs through the pattern, then repeats its tail', () => {
    const recoil = createRecoil();
    const climbed: number[] = [];
    for (let shot = 0; shot < 5; shot++) {
      const before = recoil.pitch;
      fire(recoil);
      climbed.push(Math.round(deg(recoil.pitch - before)));
    }
    expect(climbed).toEqual([1, 2, 3, 2, 3]);
  });
  it('turns the view right for a rightward kick, which lowers the yaw', () => {
    const recoil = createRecoil();
    fire(recoil);
    fire(recoil);
    expect(deg(recoil.yaw)).toBeCloseTo(-1, 1);
  });
  it('is 70% weaker while aiming', () => {
    expect(AIMED_RECOIL).toBeCloseTo(0.3);
    const [hip, aimed] = [createRecoil(), createRecoil()];
    fire(hip);
    fire(aimed, AIMED_RECOIL);
    expect(aimed.pitch).toBeCloseTo(hip.pitch * 0.3);
  });
  it('settles back once the gun is quiet, and starts the pattern again', () => {
    const recoil = createRecoil();
    fire(recoil);
    fire(recoil);
    for (let i = 0; i < 120; i++) recoil.step(1 / 60);
    expect(Math.abs(deg(recoil.pitch))).toBeLessThan(0.01);
    fire(recoil);
    expect(deg(recoil.pitch)).toBeCloseTo(1, 1);
  });
  it('is used up first by a player pulling against it, so settling cannot drag the aim past the mark', () => {
    const recoil = createRecoil();
    fire(recoil);
    const kicked = recoil.pitch;
    expect(recoil.counter({ yaw: 0, pitch: -kicked / 2 })).toEqual({ yaw: 0, pitch: 0 });
    expect(recoil.pitch).toBeCloseTo(kicked / 2);
    const rest = recoil.counter({ yaw: 0, pitch: -kicked });
    expect([recoil.pitch, rest.pitch]).toEqual([0, expect.closeTo(-kicked / 2)]);
  });
  it('leaves a move the same way as the kick to the player\'s own aim', () => {
    const recoil = createRecoil();
    fire(recoil);
    expect(recoil.counter({ yaw: 0, pitch: 0.1 }).pitch).toBe(0.1);
  });
  it('varies each kick only a little, so a pattern can be learned', () => {
    const steady = createRecoil();
    fire(steady);
    for (const random of [() => 0, () => 0.999999]) {
      const recoil = createRecoil(random);
      fire(recoil, 1, { ...gun, vary: 0.2 });
      expect(Math.abs(recoil.pitch / steady.pitch - 1)).toBeLessThan(0.2001);
    }
  });
  it.each(weapons.all())('$name kicks upward on every shot of its pattern', (weapon) => {
    const { pattern, repeatFrom } = weapon.recoil;
    expect(pattern.every(([up]) => up > 0)).toBe(true);
    expect(repeatFrom).toBeLessThan(pattern.length);
  });
});
