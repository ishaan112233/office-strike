/** Plays recordings: fetched at once, one take picked, placed left or right and far or near, and limited in number. */
import type { Sound } from '../../content/sounds';
import { createVoices, type Voice } from './voices';

export interface Placing {
  gain?: number;
  pan?: number;
  /** low-pass frequency, for distance */
  cutoff?: number;
  delay?: number;
  group?: string;
}

/** how much the speed may differ from take to take, so that repeats do not sound stamped out */
const VARY = 0.03;
/** what is left of a shot's tail when the same gun fires again */
const DUCKED = 0.35;
const OPEN = 16000; // above this a low-pass filter changes nothing worth its cost

export function createPlayer(files: readonly string[]) {
  // fetched now, so they are ready early; decoded when there is a context to decode with
  const fetched = files.map((name) => ({ name, bytes: fetch(`/assets/sounds/${name}`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null) }));
  const buffers = new Map<string, AudioBuffer>();
  const voices = createVoices();
  const last = new Map<Sound, string>();

  function pick(sound: Sound): string {
    const others = sound.files.filter((f) => f !== last.get(sound));
    const from = others.length ? others : sound.files;
    const file = from[Math.floor(Math.random() * from.length)]!;
    last.set(sound, file);
    return file;
  }

  return {
    /** a recording that fails to arrive leaves that one sound silent; the game plays on */
    decode(context: BaseAudioContext): Promise<unknown> {
      return Promise.all(fetched.map(({ name, bytes }) =>
        bytes.then(async (b) => b && buffers.set(name, await context.decodeAudioData(b))).catch(() => {})));
    },
    play(context: BaseAudioContext, out: AudioNode, sound: Sound, { gain = 1, pan = 0, cutoff = OPEN, delay = 0, group }: Placing = {}): void {
      const buffer = buffers.get(pick(sound));
      const loudness = sound.gain * gain;
      if (!buffer || !voices.admit(loudness)) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = 1 + (Math.random() * 2 - 1) * VARY;
      const level = context.createGain();
      level.gain.value = loudness;
      const side = context.createStereoPanner();
      side.pan.value = pan;
      if (cutoff < OPEN) {
        const air = context.createBiquadFilter();
        air.type = 'lowpass';
        air.frequency.value = cutoff;
        source.connect(air).connect(level);
      } else source.connect(level);
      level.connect(side).connect(out);
      const starts = context.currentTime + delay;
      const voice: Voice = {
        loudness, group, starts,
        stop: () => source.stop(),
        duck: (at = context.currentTime) => level.gain.setTargetAtTime(loudness * DUCKED, at, 0.04),
      };
      source.onended = () => voices.remove(voice);
      voices.add(voice);
      source.start(starts);
    },
  };
}
