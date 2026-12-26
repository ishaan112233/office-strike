/** Sounds are made in code with WebAudio, except reloads, which are recordings (see public/assets/LICENSES.md). */
import { reloadSounds } from '../content/reloads';
import type { ThrowableDef } from '../core/throwables';
import type { Vec3 } from '../core/types';
import { settings } from './settings';

interface Listener { x: number; z: number; yaw: number }
const SHOT = { rifle: { low: 900, length: 0.16, gain: 0.7 }, sniper: { low: 500, length: 0.5, gain: 1 }, pistol: { low: 1400, length: 0.11, gain: 0.5 } };

export function createAudio() {
  let context: AudioContext | null = null;
  let master: GainNode;
  let noise: AudioBuffer;
  // fetched at once, so they are ready by the first reload; decoded when there is a context to decode with
  const files = reloadSounds().map((name) => ({ name, bytes: fetch(`/assets/sounds/reload/${name}.wav`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null) }));
  const samples = new Map<string, AudioBuffer>();

  function ready(): AudioContext | null {
    if (!context) {
      context = new AudioContext();
      master = context.createGain();
      master.connect(context.destination);
      noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      // a recording that fails to arrive leaves that one sound silent; the game plays on
      const decoder = context;
      for (const { name, bytes } of files) void bytes.then(async (b) => b && samples.set(name, await decoder.decodeAudioData(b))).catch(() => {});
    }
    if (context.state === 'suspended') void context.resume();
    master.gain.value = settings.volume;
    return context;
  }
  addEventListener('pointerdown', () => ready());

  function output(gain: number, pan: number): GainNode {
    const level = context!.createGain();
    level.gain.value = gain;
    const side = context!.createStereoPanner();
    side.pan.value = pan;
    level.connect(side).connect(master);
    return level;
  }

  function burst(filter: BiquadFilterType, frequency: number, length: number, out: AudioNode, delay = 0): void {
    const c = context!;
    const start = c.currentTime + delay;
    const source = c.createBufferSource();
    source.buffer = noise;
    const band = c.createBiquadFilter();
    band.type = filter;
    band.frequency.value = frequency;
    const envelope = c.createGain();
    envelope.gain.setValueAtTime(1, start);
    envelope.gain.exponentialRampToValueAtTime(0.001, start + length);
    source.connect(band).connect(envelope).connect(out);
    source.start(start, Math.random() * 0.4, length);
  }

  function tone(from: number, to: number, length: number, gain: number, delay = 0, wave: OscillatorType = 'sine', pan = 0): void {
    const c = context!;
    const start = c.currentTime + delay;
    const osc = c.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + length);
    const envelope = output(gain, pan);
    envelope.gain.setValueAtTime(gain, start);
    envelope.gain.exponentialRampToValueAtTime(0.001, start + length);
    osc.connect(envelope);
    osc.start(start);
    osc.stop(start + length);
  }

  /** loudness and left/right position of a sound at `pos` */
  function place(pos: Vec3, me: Listener) {
    const dx = pos.x - me.x;
    const dz = pos.z - me.z;
    const distance = Math.hypot(dx, dz);
    const pan = distance < 1 ? 0 : (dx * Math.cos(me.yaw) - dz * Math.sin(me.yaw)) / distance;
    return { distance, pan, gain: 1 / (1 + distance / 18) };
  }

  /** what a thrown item sounds like where it first lands */
  const THUMPS: Record<ThrowableDef['sound'], (gain: number, pan: number) => void> = {
    thud(gain, pan) {
      burst('lowpass', 500, 0.12, output(0.8 * gain, pan));
      tone(160, 60, 0.12, 0.5 * gain, 0, 'sine', pan);
    },
    // two short falling squawks
    quack(gain, pan) {
      tone(720, 380, 0.14, 0.3 * gain, 0, 'sawtooth', pan);
      tone(640, 330, 0.18, 0.3 * gain, 0.17, 'sawtooth', pan);
    },
  };

  /** a short, sharp knock of metal */
  const click = (frequency: number, gain: number, delay = 0, length = 0.045) => burst('bandpass', frequency, length, output(gain, 0), delay);

  return {
    thump(sound: ThrowableDef['sound'], pos: Vec3, me: Listener): void {
      if (!ready()) return;
      const { gain, pan } = place(pos, me);
      THUMPS[sound](gain, pan);
    },
    pickup(): void {
      if (ready()) tone(520, 980, 0.09, 0.2);
    },
    shot(weapon: string, pos: Vec3, me: Listener): void {
      if (!ready()) return;
      const kind = SHOT[weapon as keyof typeof SHOT] ?? SHOT.rifle;
      const { gain, pan, distance } = place(pos, me);
      const out = output(kind.gain * gain, pan);
      const delay = Math.min(distance / 340, 0.6);
      burst('lowpass', Math.max(300, 5000 - distance * 40), kind.length, out, delay);
      burst('lowpass', kind.low * 0.3, kind.length * 1.6, out, delay);
    },
    step(pos: Vec3, me: Listener): void {
      if (!ready()) return;
      const { gain, pan } = place(pos, me);
      burst('bandpass', 260, 0.07, output(0.5 * gain * gain, pan));
    },
    impact(pos: Vec3, me: Listener): void {
      if (!ready()) return;
      const { gain, pan } = place(pos, me);
      burst('highpass', 2500, 0.06, output(0.35 * gain, pan));
    },
    explode(pos: Vec3, me: Listener): void {
      if (!ready()) return;
      const { gain, pan, distance } = place(pos, me);
      const out = output(1.6 * gain, pan);
      burst('lowpass', Math.max(200, 1500 - distance * 20), 0.9, out);
      burst('lowpass', 180, 1.3, out);
    },
    ringing(seconds: number): void {
      if (ready()) tone(3400, 3300, seconds, 0.12);
    },
    /** a recorded part of a reload, heard by the player doing it */
    foley(name: string): void {
      const buffer = samples.get(name);
      if (!buffer || !ready()) return;
      const source = context!.createBufferSource();
      source.buffer = buffer;
      source.connect(output(0.8, 0));
      source.start();
    },
    /** going through a fallen player's bag */
    loot(): void {
      if (!ready()) return;
      for (const delay of [0.05, 0.7, 1.2]) click(1800, 0.4, delay, 0.05);
    },
    hitMarker(kill: boolean): void {
      if (!ready()) return;
      tone(kill ? 900 : 1700, kill ? 450 : 1500, kill ? 0.22 : 0.05, 0.25);
    },
    hurt(): void {
      if (!ready()) return;
      tone(180, 70, 0.18, 0.5);
    },
  };
}
export type Audio = ReturnType<typeof createAudio>;
