import type { Grip } from './types';

/** The round grenade in the right palm, lever under the hand. */
export const frag: Grip = {
  hip: [0.14, -0.13, -0.42],
  aim: [0.14, -0.13, -0.42],
  kick: 0,
  object: { at: [0, 0.012, 0], turn: [0, 3.14, 0], size: 0.55 },
  right: {
    wrist: [0.0918, 0.0191, 0.103], fingers: [-0.16, -0.14, -0.98], palm: [-0.99, 0, 0.15], curl: 0.7,
    middle: [0.25, 0.36, 0.35], ring: [0.24, 1.46, 0.35], pink: [0.38, 0.93, 0.35],
    point: [[-0.62, -0.49, -0.62], [-0.98, -0.07, -0.18], [-1, 0, 0]],
    thumb: [[-0.88, 0.46, -0.11], [-0.81, 0, -0.59], [-0.72, -0.48, -0.5]],
  },
};
