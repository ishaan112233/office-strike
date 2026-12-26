import { describe, expect, it } from 'vitest';
import { runsWithGunDown } from '../../src/client/scene/pose';

describe('sprint pose', () => {
  it('carries the gun low while sprinting', () => {
    expect(runsWithGunDown(9, Infinity)).toBe(true);
  });
  it('brings the gun up just after a shot', () => {
    expect(runsWithGunDown(9, 0.1)).toBe(false);
  });
  it('never lowers the gun at walking speed', () => {
    expect(runsWithGunDown(3, Infinity)).toBe(false);
  });
});
