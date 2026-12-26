/** The small cues made in code: knocks, chimes and the ringing in the ears. */
export function createSynth(context: BaseAudioContext, out: AudioNode) {
  const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  function output(gain: number, pan: number): GainNode {
    const level = context.createGain();
    level.gain.value = gain;
    const side = context.createStereoPanner();
    side.pan.value = pan;
    level.connect(side).connect(out);
    return level;
  }

  return {
    burst(filter: BiquadFilterType, frequency: number, length: number, gain: number, pan = 0): void {
      const start = context.currentTime;
      const source = context.createBufferSource();
      source.buffer = noise;
      const band = context.createBiquadFilter();
      band.type = filter;
      band.frequency.value = frequency;
      const envelope = context.createGain();
      envelope.gain.setValueAtTime(1, start);
      envelope.gain.exponentialRampToValueAtTime(0.001, start + length);
      source.connect(band).connect(envelope).connect(output(gain, pan));
      source.start(start, Math.random() * 0.4, length);
    },
    tone(from: number, to: number, length: number, gain: number, delay = 0, wave: OscillatorType = 'sine', pan = 0): void {
      const start = context.currentTime + delay;
      const osc = context.createOscillator();
      osc.type = wave;
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(to, start + length);
      const envelope = output(gain, pan);
      envelope.gain.setValueAtTime(gain, start);
      envelope.gain.exponentialRampToValueAtTime(0.001, start + length);
      osc.connect(envelope);
      osc.start(start);
      osc.stop(start + length);
    },
  };
}
export type Synth = ReturnType<typeof createSynth>;
