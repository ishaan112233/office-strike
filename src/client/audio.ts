/**
 * What the game sounds like. Shots, footsteps, grenades, loot and reloads are recordings, listed in
 * src/content/sounds (credits in public/assets/LICENSES.md). The small cues are made in code.
 */
import { BOUNCE_SOUND, BURST_SOUNDS, DEFAULT_SURFACE, LAUNCH_SOUNDS, gunSound, LOOT_SOUND, reloadFile, soundFiles, STEP_SOUNDS, THROW_SOUND, type Pace, type Sound } from '../content/sounds';
import type { ThrowableDef } from '../core/throwables';
import type { Vec3 } from '../core/types';
import { settings } from './settings';
import { place, type Listener } from './sound/place';
import { createPlayer } from './sound/player';
import { createSynth, type Synth } from './sound/synth';

/** metres at which each kind of sound is half as loud */
const REACH = { shot: 35, step: 14, blast: 35, knock: 12 };
/** your own feet, next to other people's: quieter, so that theirs can be heard */
const OWN_STEP = 0.7;
/** room left under full scale before the limiter, for many sounds at once */
const HEADROOM = 0.8;

export function createAudio(surface?: string) {
  const player = createPlayer(soundFiles(surface));
  const steps = STEP_SOUNDS[surface ?? DEFAULT_SURFACE] ?? STEP_SOUNDS[DEFAULT_SURFACE]!;
  const reloads = new Map<string, Sound>();
  let context: AudioContext | null = null;
  let volume: GainNode;
  let bus: GainNode;
  let synth: Synth;

  function ready(): AudioContext | null {
    if (!context) {
      context = new AudioContext();
      volume = context.createGain();
      volume.connect(context.destination);
      // holds back the peaks of a big firefight, which would otherwise crackle
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -8;
      limiter.knee.value = 4;
      limiter.ratio.value = 16;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.15;
      limiter.connect(volume);
      bus = context.createGain();
      bus.gain.value = HEADROOM;
      bus.connect(limiter);
      synth = createSynth(context, bus);
      void player.decode(context);
    }
    // an iPhone calls it 'interrupted' after a phone call
    if (context.state !== 'running') void context.resume();
    volume.gain.value = settings.volume;
    return context;
  }
  // an iPhone lets sound start only once the finger has lifted
  for (const type of ['pointerdown', 'touchend']) addEventListener(type, () => ready());

  const play = (sound: Sound, placing?: Parameters<typeof player.play>[3]): void => {
    if (ready()) player.play(context!, bus, sound, placing);
  };

  /** what a thrown item sounds like where it first lands */
  const THUMPS: Record<ThrowableDef['sound'], (gain: number, pan: number) => void> = {
    thud(gain, pan) {
      synth.burst('lowpass', 500, 0.12, 0.8 * gain, pan);
      synth.tone(160, 60, 0.12, 0.5 * gain, 0, 'sine', pan);
    },
    // two short falling squawks
    quack(gain, pan) {
      synth.tone(720, 380, 0.14, 0.3 * gain, 0, 'sawtooth', pan);
      synth.tone(640, 330, 0.18, 0.3 * gain, 0.17, 'sawtooth', pan);
    },
  };

  return {
    /** `by` is who fired: their next shot pushes the tail of this one back */
    shot(weapon: string, pos: Vec3, me: Listener, by: string): void {
      const at = place(pos, me, REACH.shot);
      const { near, far } = gunSound(weapon);
      const placing = { pan: at.pan, delay: at.delay };
      const mix = (at.farness * Math.PI) / 2;
      if (at.farness < 1) play(near, { ...placing, gain: at.gain * Math.cos(mix), cutoff: at.cutoff, group: `${by} ${weapon}` });
      if (at.farness > 0) play(far, { ...placing, gain: at.gain * Math.sin(mix), cutoff: at.cutoff * 2, group: `${by} ${weapon} far` });
    },
    step(pos: Vec3, me: Listener, pace: Pace, own: boolean): void {
      const at = place(pos, me, REACH.step);
      play(steps[pace], own ? { gain: OWN_STEP } : { gain: at.gain * at.gain, pan: at.pan, cutoff: at.cutoff });
    },
    /** a grenade leaving a hand, or a rocket its tube. Items have no pin, so they are silent here. */
    toss(kind: string, pos: Vec3, me: Listener): void {
      if (!BURST_SOUNDS[kind]) return;
      const launch = LAUNCH_SOUNDS[kind];
      const at = place(pos, me, launch ? REACH.shot : REACH.knock);
      play(launch ?? THROW_SOUND, { gain: at.gain, pan: at.pan, cutoff: at.cutoff });
    },
    bounce(pos: Vec3, me: Listener): void {
      const at = place(pos, me, REACH.knock);
      play(BOUNCE_SOUND, { gain: at.gain, pan: at.pan, cutoff: at.cutoff, delay: at.delay });
    },
    explode(kind: string, pos: Vec3, me: Listener): void {
      const at = place(pos, me, REACH.blast);
      const sound = BURST_SOUNDS[kind];
      if (sound) play(sound, { gain: at.gain, pan: at.pan, cutoff: at.cutoff, delay: at.delay });
    },
    /** going through a fallen player's bag */
    loot(): void {
      play(LOOT_SOUND);
    },
    /** a recorded part of a reload, heard by the player doing it */
    foley(name: string): void {
      let sound = reloads.get(name);
      if (!sound) reloads.set(name, (sound = { files: [reloadFile(name)], gain: 0.9 }));
      play(sound);
    },
    thump(sound: ThrowableDef['sound'], pos: Vec3, me: Listener): void {
      if (!ready()) return;
      const { gain, pan } = place(pos, me, 18);
      THUMPS[sound](gain, pan);
    },
    pickup(): void {
      if (ready()) synth.tone(520, 980, 0.09, 0.2);
    },
    impact(pos: Vec3, me: Listener): void {
      if (!ready()) return;
      const { gain, pan } = place(pos, me, 18);
      synth.burst('highpass', 2500, 0.06, 0.35 * gain, pan);
    },
    ringing(seconds: number): void {
      if (ready()) synth.tone(3400, 3300, seconds, 0.12);
    },
    hitMarker(kill: boolean): void {
      if (!ready()) return;
      synth.tone(kill ? 900 : 1700, kill ? 450 : 1500, kill ? 0.22 : 0.05, 0.25);
    },
    hurt(): void {
      if (ready()) synth.tone(180, 70, 0.18, 0.5);
    },
  };
}
export type Audio = ReturnType<typeof createAudio>;
