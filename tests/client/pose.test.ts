import { describe, expect, it } from 'vitest';
import { isRunning, runsWithGunDown } from '../../src/client/scene/pose';
import { SPEED, SPRINT_SLOW } from '../../src/core/constants';

describe('sprint pose', () => {
  it('carries the gun low while sprinting', () => {
    expect(runsWithGunDown(9, Infinity)).toBe(true);
  });
  it('brings the gun up just after a shot', () => {
    expect(runsWithGunDown(9, 0.1)).toBe(false);
  });
  it('still runs when firing slows the sprint, and jogs when aiming does', () => {
    expect(isRunning(SPEED.sprint * SPRINT_SLOW.fire)).toBe(true);
    expect(isRunning(SPEED.sprint * SPRINT_SLOW.aim)).toBe(false);
  });
  it('never lowers the gun at walking speed', () => {
    expect(runsWithGunDown(3, Infinity)).toBe(false);
  });
});
