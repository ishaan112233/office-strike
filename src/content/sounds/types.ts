/**
 * One sound of the game: any of the files, picked at random and never the same twice running.
 * Files are under public/assets/sounds. `gain` is its loudness next to the other sounds.
 */
export interface Sound {
  files: readonly string[];
  gain: number;
}
export interface GunSound {
  near: Sound;
  /** recorded from far off: duller, with a trace of the open air's echo */
  far: Sound;
}
export type Pace = 'walk' | 'run';

/** `name-1.mp3` to `name-<count>.mp3` */
export const takes = (name: string, count: number): string[] => Array.from({ length: count }, (_, i) => `${name}-${i + 1}.mp3`);
