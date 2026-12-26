import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createGait } from '../../src/client/sound/gait';
import { place } from '../../src/client/sound/place';
import { createVoices, type Voice } from '../../src/client/sound/voices';
import { grenades } from '../../src/content/grenades';
import { maps } from '../../src/content/maps';
import { BOUNCE_SOUND, BURST_SOUNDS, gunSound, LOOT_SOUND, soundFiles, STEP_SOUNDS, THROW_SOUND } from '../../src/content/sounds';
import { weapons } from '../../src/content/weapons';
import { SPEED } from '../../src/core/constants';

const ROOT = 'public/assets/sounds';
const all = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? all(`${dir}/${f.name}`) : [`${dir}/${f.name}`]));
const everyFile = [...new Set(maps.all().flatMap((m) => soundFiles(m.surface)))];

describe('the sound of each thing in the game', () => {
  it.each(weapons.all().map((w) => w.id))('%s has its own near and far shot', (id) => {
    const { near, far } = gunSound(id);
    expect(near.files.length).toBeGreaterThan(1); // or automatic fire sounds like a loop
    expect(far.files.length).toBeGreaterThan(1);
    for (const other of weapons.all().filter((w) => w.id !== id)) expect(gunSound(other.id).near.files).not.toEqual(near.files);
  });
  it.each(grenades.all().map((g) => g.id))('%s grenade has its own bang', (id) => {
    expect(BURST_SOUNDS[id]?.files.length).toBeGreaterThan(0);
  });
  it.each(maps.all().map((m) => [m.id, m.surface] as const))('%s has footsteps for its ground', (_, surface) => {
    const steps = STEP_SOUNDS[surface!]!;
    expect(steps.walk.files.length).toBeGreaterThanOrEqual(4);
    expect(steps.run.files.length).toBeGreaterThanOrEqual(4);
    expect(steps.walk.gain).toBeLessThan(steps.run.gain);
  });
  it('covers the throw, the bounce and the loot', () => {
    for (const sound of [THROW_SOUND, BOUNCE_SOUND, LOOT_SOUND]) expect(sound.files.length).toBeGreaterThan(0);
  });
  it('loads only the ground of the map being played', () => {
    const files = soundFiles('metal');
    expect(files.some((f) => f.startsWith('steps/metal'))).toBe(true);
    expect(files.some((f) => f.startsWith('steps/gravel'))).toBe(false);
  });
});

describe('the sound files', () => {
  it('are all there', () => {
    for (const file of everyFile) expect(existsSync(`${ROOT}/${file}`), file).toBe(true);
  });
  it('are all used', () => {
    for (const path of all(ROOT)) expect(everyFile, path).toContain(path.slice(ROOT.length + 1));
  });
  it('are all credited', () => {
    const credits = readFileSync('public/assets/LICENSES.md', 'utf8');
    for (const file of everyFile) expect(credits, file).toContain(file.split('/').at(-1)!.replace(/(-\d+)?\.(mp3|wav)$/, ''));
  });
  it('stay a small download', () => {
    const bytes = all(ROOT).reduce((sum, path) => sum + statSync(path).size, 0);
    expect(bytes).toBeLessThan(1.5 * 1024 * 1024);
  });
});

describe('where a sound comes from', () => {
  const me = { x: 0, z: 0, yaw: 0 };
  it('is loudest and clearest close by, and dull and faint far off', () => {
    const near = place({ x: 0, y: 0, z: -2 }, me, 20);
    const far = place({ x: 0, y: 0, z: -80 }, me, 20);
    expect(near.gain).toBeGreaterThan(far.gain);
    expect(near.cutoff).toBeGreaterThan(far.cutoff);
    expect(far.cutoff).toBeGreaterThanOrEqual(700);
    expect([near.farness, far.farness]).toEqual([0, 1]);
  });
  it('is on the side it comes from', () => {
    expect(place({ x: 10, y: 0, z: 0 }, me, 20).pan).toBeCloseTo(1);
    expect(place({ x: -10, y: 0, z: 0 }, me, 20).pan).toBeCloseTo(-1);
    expect(place({ x: 0, y: 0, z: 0 }, me, 20).pan).toBe(0);
  });
  it('arrives late from far away', () => {
    expect(place({ x: 0, y: 0, z: -68 }, me, 20).delay).toBeCloseTo(0.2);
    expect(place({ x: 0, y: 0, z: -900 }, me, 20).delay).toBe(0.6);
  });
});

describe('the limit on sounds at once', () => {
  const voice = (loudness: number, group?: string) => {
    const log: string[] = [];
    const v: Voice = { loudness, group, stop: () => void log.push('stop'), duck: () => void log.push('duck') };
    return { v, log };
  };
  it('drops the faintest to make room for a louder one', () => {
    const voices = createVoices(2);
    const faint = voice(0.1);
    const loud = voice(0.9);
    voices.add(faint.v);
    voices.add(loud.v);
    expect(voices.admit(0.5)).toBe(true);
    expect(faint.log).toEqual(['stop']);
    expect(loud.log).toEqual([]);
  });
  it('leaves out a sound fainter than all those playing', () => {
    const voices = createVoices(1);
    const playing = voice(0.5);
    voices.add(playing.v);
    expect(voices.admit(0.2)).toBe(false);
    expect(playing.log).toEqual([]);
  });
  it('frees its place when a sound ends', () => {
    const voices = createVoices(1);
    const playing = voice(0.5);
    voices.add(playing.v);
    voices.remove(playing.v);
    expect(voices.admit(0.1)).toBe(true);
  });
  it('turns down the tail of the same gun when it fires again', () => {
    const voices = createVoices(8);
    const first = voice(1, 'bot-1');
    const other = voice(1, 'bot-2');
    voices.add(first.v);
    voices.add(other.v);
    voices.add(voice(1, 'bot-1').v);
    expect(first.log).toEqual(['duck']);
    expect(other.log).toEqual([]);
  });
});

describe('footfalls', () => {
  /** metres a second held for a time, and the footfalls heard */
  const travel = (speed: number, seconds: number) => {
    const gait = createGait();
    const heard: string[] = [];
    for (let i = 0; i < seconds * 60; i++) {
      const pace = gait(speed / 60, 1 / 60);
      if (pace) heard.push(pace);
    }
    return heard;
  };
  it('walk and run sound different, and running falls more often', () => {
    const walk = travel(SPEED.walk, 6);
    const run = travel(SPEED.sprint, 6);
    expect(new Set(walk)).toEqual(new Set(['walk']));
    expect(new Set(run)).toEqual(new Set(['run']));
    expect(run.length).toBeGreaterThan(walk.length * 1.5);
    expect(walk.length / 6).toBeGreaterThan(1.5); // a walking person steps about twice a second
    expect(run.length / 6).toBeLessThan(4.5);
  });
  it('are silent standing still', () => {
    expect(travel(0, 5)).toEqual([]);
  });
});
