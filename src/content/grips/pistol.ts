import type { Grip } from './types';

/** One hand: the left only comes in to reload. */
export const pistol: Grip = {
  hip: [0.18, -0.12, -0.44],
  aim: [0, -0.0855, -0.4],
  kick: 0.07,
  right: {
    wrist: [0.0597, 0.0212, 0.1081], fingers: [-0.24, -0.23, -0.94], palm: [-0.98, 0.04, 0.18], curl: 0.9,
    middle: [0.49, 1.38, 0.65], ring: [0.33, 1.31, 0.65], pink: [0.33, 1.31, 0.65],
    point: [[0.35, 0.01, -0.94], [-0.74, 0.14, -0.66], [-0.9, 0, 0.44]],
    thumb: [[-0.61, -0.26, -0.75], [-0.6, 0.24, -0.76], [-0.02, 0.02, -1]],
  },
};
