/** Drop the empty magazine, push a fresh one up into the grip, then rack the slide. */
import type { HandKey, ReloadClip, Triple } from './types';

/** the left hand under a magazine, palm up */
const onMagazine = (at: number, wrist: Triple = [-0.035, -0.095, 0.04]): HandKey =>
  ({ at, on: 'magazine', wrist, fingers: [0.6, 0.35, -0.7], palm: [0.35, 1, 0.2], curl: 0.8 });
/** the left hand over the back of the slide */
const onSlide = (at: number): HandKey =>
  ({ at, on: 'slide', wrist: [-0.045, -0.015, 0.105], fingers: [0.5, 0.3, -0.8], palm: [0.85, -0.5, 0.1], curl: 0.9 });

export const pistol: ReloadClip = {
  gun: [
    { at: 0 },
    // brought up to the middle of the view and turned side on, so the grip and its foot are in sight
    { at: 0.14, move: [-0.085, 0.048, -0.02], turn: [0.3, 0.75, -0.35] },
    { at: 0.6, move: [-0.085, 0.048, -0.02], turn: [0.3, 0.75, -0.35] },
    { at: 0.65, move: [-0.085, 0.066, -0.02], turn: [0.38, 0.75, -0.35] }, // the palm strikes the magazine home
    { at: 0.76, move: [-0.065, 0.035, -0.04], turn: [0.1, 0.55, 0.15] },
    { at: 0.9, move: [-0.065, 0.035, -0.04], turn: [0.1, 0.55, 0.15] },
    { at: 1 },
  ],
  parts: [
    {
      name: 'magazine', nodes: /magazine_loaded$/, seat: [0, 0.006, 0.012], loose: true, // unseen inside the grip otherwise
      keys: [
        { at: 0 }, { at: 0.16 },
        { at: 0.3, move: [0, -0.2, 0.055] },
        { at: 0.34, move: [-0.02, -0.34, 0.08], hidden: true },
        { at: 0.44, move: [-0.08, -0.22, 0.09] },
        { at: 0.56, move: [0, -0.07, 0.02] },
        { at: 0.64 }, { at: 1 },
      ],
    },
    {
      name: 'slide', nodes: /slide_a$/,
      keys: [{ at: 0 }, { at: 0.78 }, { at: 0.84, move: [0, 0, 0.042] }, { at: 0.87, move: [0, 0, 0.042] }, { at: 0.89 }, { at: 1 }],
    },
  ],
  left: [
    { at: 0 }, { at: 0.08 },
    { at: 0.32, wrist: [-0.14, -0.36, 0.08] },
    onMagazine(0.44), onMagazine(0.56), onMagazine(0.62),
    onMagazine(0.66, [-0.03, -0.08, 0.035]),
    onSlide(0.77), onSlide(0.84), onSlide(0.87),
    { at: 0.97 }, { at: 1 },
  ],
  sounds: [
    { at: 0.16, play: 'pistol-mag-out' }, { at: 0.6, play: 'pistol-mag-in' },
    { at: 0.775, play: 'pistol-slide-back' }, { at: 0.87, play: 'pistol-slide-forward' },
  ],
};
