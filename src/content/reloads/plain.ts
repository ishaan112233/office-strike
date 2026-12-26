import type { ReloadClip } from './types';

/** For a gun with no animation of its own: it dips and tilts while the left hand fetches rounds. */
export const plain: ReloadClip = {
  gun: [{ at: 0 }, { at: 0.2, move: [-0.03, -0.03, 0], turn: [-0.3, 0, 0.5] }, { at: 0.8, move: [-0.03, -0.03, 0], turn: [-0.3, 0, 0.5] }, { at: 1 }],
  parts: [],
  left: [{ at: 0 }, { at: 0.45, wrist: [-0.1, -0.35, 0.05] }, { at: 0.8, wrist: [-0.04, -0.08, -0.05] }, { at: 1 }],
  sounds: [{ at: 0.2, play: 'pistol-mag-out' }, { at: 0.7, play: 'pistol-mag-in' }],
};
