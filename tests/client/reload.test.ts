import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createReloadClock } from '../../src/client/scene/reload/clock';
import { cuesBetween, sampleHand, sampleMove, type HandValues } from '../../src/client/scene/reload/timeline';
import { ammoSign, showsCrosshair } from '../../src/client/ui/ammoSign';
import { DEFAULT_RELOAD, reloadFor, reloadSounds } from '../../src/content/reloads';
import type { MoveKey } from '../../src/content/reloads/types';
import { weapons } from '../../src/content/weapons';

describe('reload clock', () => {
  it('runs from 0 to 1 over the reload time of the gun', () => {
    const clock = createReloadClock();
    clock.note('rifle', true, 2.5, 1000);
    expect(clock.progress(1000)).toBe(0);
    expect(clock.progress(2250)).toBeCloseTo(0.5);
    expect(clock.progress(9000)).toBe(1);
  });
  it('keeps its start while the reload goes on', () => {
    const clock = createReloadClock();
    clock.note('rifle', true, 2, 1000);
    clock.note('rifle', true, 2, 2000);
    expect(clock.progress(2000)).toBeCloseTo(0.5);
  });
  it('is off when nothing is reloading', () => {
    const clock = createReloadClock();
    expect(clock.progress(0)).toBeNull();
    clock.note('rifle', true, 2, 1000);
    clock.note('rifle', false, 2, 1500);
    expect(clock.progress(1500)).toBeNull();
  });
  it('starts again when another gun is taken up in mid-reload', () => {
    const clock = createReloadClock();
    clock.note('rifle', true, 2, 1000);
    clock.note('pistol', true, 1.6, 2000);
    expect(clock.progress(2800)).toBeCloseTo(0.5);
  });
});

describe('reload timeline', () => {
  const keys: MoveKey[] = [{ at: 0 }, { at: 0.5, move: [0, -1, 0], turn: [2, 0, 0], hidden: true }, { at: 1 }];

  it('moves smoothly between two moments, and is at rest at both ends', () => {
    expect(sampleMove(keys, 0).move).toEqual([0, 0, 0]);
    expect(sampleMove(keys, 0.25).move[1]).toBeCloseTo(-0.5);
    expect(sampleMove(keys, 0.25).turn[0]).toBeCloseTo(1);
    expect(sampleMove(keys, 1).move).toEqual([0, 0, 0]);
  });
  it('hides a part from the moment that says so until the next', () => {
    expect(sampleMove(keys, 0.49).hidden).toBe(false);
    expect(sampleMove(keys, 0.5).hidden).toBe(true);
    expect(sampleMove(keys, 0.99).hidden).toBe(true);
    expect(sampleMove(keys, 1).hidden).toBe(false);
  });
  it('lets a hand follow the part it holds', () => {
    const rest: HandValues = { wrist: [0, 0, 0], fingers: [0, 0, -1], palm: [1, 0, 0], curl: 0.5 };
    const hand = sampleHand([{ at: 0, on: 'mag', wrist: [0, 0, 1], curl: 1 }, { at: 1 }], 0, rest, () => [0, -2, 0]);
    expect(hand.wrist).toEqual([0, -2, 1]);
    expect(hand.curl).toBe(1);
    expect(sampleHand([{ at: 0, on: 'mag' }, { at: 1 }], 1, rest, () => [0, -2, 0]).wrist).toEqual([0, 0, 0]);
  });
  it('plays each sound once, as its moment passes', () => {
    const sounds = [{ at: 0, play: 'magOut' }, { at: 0.5, play: 'magIn' }] as const;
    expect(cuesBetween(sounds, -1, 0)).toEqual(['magOut']);
    expect(cuesBetween(sounds, 0, 0.4)).toEqual([]);
    expect(cuesBetween(sounds, 0.4, 0.6)).toEqual(['magIn']);
    expect(cuesBetween(sounds, 0.6, 1)).toEqual([]);
  });
});

/** names of the parts inside a gun's .glb file */
const partNames = (id: string): string[] => {
  const file = readFileSync(`public/assets/models/${id}.glb`);
  return JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12))).nodes.map((n: { name?: string }) => n.name ?? '');
};
const tracksOf = (id: string) => {
  const clip = reloadFor(id);
  return [clip.gun, clip.left, clip.right ?? [], ...clip.parts.map((p) => p.keys)].filter((t) => t.length);
};

describe.each(weapons.all().map((w) => w.id))('%s reload', (id) => {
  it('has its own animation', () => {
    expect(reloadFor(id)).not.toBe(DEFAULT_RELOAD);
  });
  it('runs from start to finish in order, and ends ready to fire', () => {
    for (const track of tracksOf(id)) {
      const times = track.map((k) => k.at);
      expect(times).toEqual([...times].sort((a, b) => a - b));
      expect([times[0], times.at(-1)]).toEqual([0, 1]);
      expect(Object.keys(track.at(-1)!)).toEqual(['at']);
    }
  });
  it('only moves parts that are in the gun file', () => {
    const names = partNames(id);
    for (const part of reloadFor(id).parts) expect(names.filter((n) => part.nodes.test(n)), String(part.nodes)).not.toEqual([]);
  });
  it('only lets hands hold parts that it moves', () => {
    const clip = reloadFor(id);
    const held = [...clip.left, ...(clip.right ?? [])].flatMap((k) => (k.on ? [k.on] : []));
    for (const name of held) expect(clip.parts.map((p) => p.name)).toContain(name);
  });
});

/** a recording's loudness over time, read straight from the .wav file */
const recording = (name: string) => {
  const file = readFileSync(`public/assets/sounds/reload/${name}.wav`);
  const rate = file.readUInt32LE(24);
  const from = file.indexOf('data') + 8;
  const samples = Array.from({ length: (file.length - from) >> 1 }, (_, i) => Math.abs(file.readInt16LE(from + i * 2)) / 32768);
  return { channels: file.readUInt16LE(22), seconds: samples.length / rate, peak: Math.max(...samples), heardAt: samples.findIndex((v) => v > 0.1) / rate };
};

describe('reload sounds', () => {
  const guns = weapons.all().map((w) => w.id);

  it('are recordings, one file each, short and heard as soon as they are played', () => {
    for (const name of reloadSounds()) {
      expect(existsSync(`public/assets/sounds/reload/${name}.wav`), name).toBe(true);
      const sound = recording(name);
      expect(sound.channels, name).toBe(1);
      expect(sound.seconds, name).toBeLessThan(0.6);
      expect(sound.peak, name).toBeGreaterThan(0.5);
      expect(sound.heardAt, name).toBeGreaterThanOrEqual(0);
      expect(sound.heardAt, name).toBeLessThan(0.15); // or the click comes after the part has moved
    }
  });

  it('are not shared between guns, and are credited', () => {
    const all = guns.flatMap((id) => [...new Set(reloadFor(id).sounds.map((s) => s.play))]);
    expect(all.length).toBe(new Set(all).size);
    const credits = readFileSync('public/assets/LICENSES.md', 'utf8');
    for (const name of reloadSounds()) expect(credits, name).toContain(name);
  });
});

it('gives a gun with no animation of its own a plain one', () => {
  expect(reloadFor('crossbow')).toBe(DEFAULT_RELOAD);
});

describe('the sign by the crosshair', () => {
  it('says reloading while the gun reloads', () => {
    expect(ammoSign({ gun: true, reloading: true, ammo: 0, reserve: 30 })).toBe('reloading');
  });
  it('says empty, not reloading, when no rounds are left at all', () => {
    expect(ammoSign({ gun: true, reloading: false, ammo: 0, reserve: 0 })).toBe('empty');
  });
  it('says nothing with rounds in the gun, or with no gun in hand', () => {
    expect(ammoSign({ gun: true, reloading: false, ammo: 3, reserve: 0 })).toBeNull();
    expect(ammoSign({ gun: false, reloading: false, ammo: 0, reserve: 0 })).toBeNull();
  });
});

describe('the crosshair', () => {
  it('makes way for the reload ring, and is back as soon as the gun is loaded', () => {
    expect(showsCrosshair(false, 'reloading')).toBe(false);
    expect(showsCrosshair(false, null)).toBe(true);
  });
  it('stays with an empty gun, and is hidden while aiming down a sight', () => {
    expect(showsCrosshair(false, 'empty')).toBe(true);
    expect(showsCrosshair(true, null)).toBe(false);
  });
});
