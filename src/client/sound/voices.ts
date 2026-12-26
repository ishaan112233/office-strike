/** Keeps the number of sounds at once in bounds, however many players are firing. */
export interface Voice {
  loudness: number;
  /** sounds of one group (one player's gun) push each other into the background */
  group?: string;
  /** audio clock time at which it is first heard */
  starts?: number;
  stop(): void;
  /** fade into the background from that time on */
  duck(at?: number): void;
}

export const MAX_VOICES = 32;

export function createVoices(max = MAX_VOICES) {
  let live: Voice[] = [];
  return {
    /** makes room for a new sound; false if it is fainter than everything already playing */
    admit(loudness: number): boolean {
      if (live.length < max) return true;
      const faintest = live.reduce((a, b) => (b.loudness < a.loudness ? b : a));
      if (faintest.loudness >= loudness) return false;
      faintest.stop();
      live = live.filter((v) => v !== faintest);
      return true;
    },
    add(voice: Voice): void {
      if (voice.group) for (const v of live) if (v.group === voice.group) v.duck(voice.starts);
      live.push(voice);
    },
    remove(voice: Voice): void {
      live = live.filter((v) => v !== voice);
    },
  };
}
