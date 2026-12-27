import { describe, expect, it } from 'vitest';
import { controlMode } from '../../src/client/device/mode';
import { createPlayGate } from '../../src/client/device/playGate';
import { installPlatform } from '../../src/client/install/platform';
import { roomCodeIn } from '../../src/client/roomCode';
import { pixelRatio } from '../../src/client/scene/gl';
import { cappedSize } from '../../src/client/scene/textureCap';
import { RUN_ARC, steer } from '../../src/client/touch/stick';

describe('touch or desktop', () => {
  const phone = { coarsePointer: true, touchPoints: 5, canLockPointer: true };
  const touchLaptop = { coarsePointer: false, touchPoints: 10, canLockPointer: true };
  it('gives a phone the touch controls and a laptop with a touch screen the keyboard', () => {
    expect(controlMode('auto', phone)).toBe('touch');
    expect(controlMode('auto', touchLaptop)).toBe('desktop');
  });
  it('follows the player, except where the mouse cannot be held', () => {
    expect(controlMode('desktop', phone)).toBe('desktop');
    expect(controlMode('touch', touchLaptop)).toBe('touch');
    expect(controlMode('desktop', { ...phone, canLockPointer: false })).toBe('touch');
  });
});

describe('the play switch on a touch screen', () => {
  it('never asks for the mouse, and tells listeners once per change', () => {
    const page = Object.assign(new EventTarget(), { pointerLockElement: null, exitPointerLock: () => { throw new Error('not on iPhone'); } });
    const canvas = { requestPointerLock: () => { throw new Error('not on iPhone'); } };
    const gate = createPlayGate(canvas as unknown as HTMLCanvasElement, () => 'touch', page as unknown as Document);
    const heard: boolean[] = [];
    gate.onChange((playing) => heard.push(playing));
    gate.enter();
    gate.enter();
    expect(gate.playing()).toBe(true);
    gate.leave();
    gate.leave();
    expect(heard).toEqual([true, false]);
  });
});

describe('the thumb stick', () => {
  it('does nothing near its middle', () => {
    expect(steer(5, -5, 60)).toEqual({ moveX: 0, moveZ: 0, sprint: false });
  });
  it('walks on a small push and runs on a full one forward', () => {
    expect(steer(0, -30, 60)).toMatchObject({ moveZ: 1, sprint: false });
    expect(steer(0, -60, 60)).toMatchObject({ moveZ: 1, sprint: true });
  });
  it('never runs sideways or backwards, as with the keys', () => {
    expect(steer(90, 0, 60).sprint).toBe(false);
    expect(steer(0, 90, 60).sprint).toBe(false);
    const past = RUN_ARC + 0.05;
    expect(steer(Math.sin(past) * 90, -Math.cos(past) * 90, 60).sprint).toBe(false);
  });
  it('keeps the direction the thumb points in', () => {
    const { moveX, moveZ } = steer(30, -40, 60);
    expect([moveX, moveZ]).toEqual([0.6, 0.8]);
  });
});

describe('which browser the install popup speaks to', () => {
  const at = (userAgent: string, touchPoints = 5, standalone = false) => installPlatform({ userAgent, touchPoints, standalone });
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15';
  it.each([
    [`${iphone} Version/18.0 Mobile/15E148 Safari/604.1`, 'ios-safari'],
    [`${iphone} CriOS/141.0 Mobile/15E148 Safari/604.1`, 'ios-other'],
    [`${iphone} Mobile/15E148 Instagram 400.0`, 'in-app'],
    ['Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/141.0 Mobile Safari/537.36', 'android'],
    ['Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 Chrome/141.0', 'in-app'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15', 'ios-safari'],
  ])('%s', (agent, platform) => expect(at(agent)).toBe(platform));
  it('says nothing to a computer or to the installed game', () => {
    expect(at('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/141.0', 0)).toBe('desktop');
    expect(at(iphone, 5, true)).toBe('installed');
  });
});

describe('small things a phone needs', () => {
  it('takes the room code out of a pasted link', () => {
    expect(roomCodeIn('https://office-strike.vercel.app/r/abc234')).toBe('ABC234');
    expect(roomCodeIn(' abc234 ')).toBe('ABC234');
  });
  it('halves a large texture and leaves a small one alone', () => {
    expect(cappedSize(1024, 1024, 512)).toEqual({ width: 512, height: 512 });
    expect(cappedSize(1024, 256, 512)).toEqual({ width: 512, height: 128 });
    expect(cappedSize(512, 512, 512)).toBeNull();
  });
  it('draws a phone on low sharper than a laptop on low', () => {
    expect(pixelRatio('low', 'touch', 3)).toBe(1.25);
    expect(pixelRatio('low', 'desktop', 2)).toBe(0.75);
    expect(pixelRatio('high', 'touch', 3)).toBe(1.5);
  });
});
