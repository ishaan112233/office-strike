import type { Grip } from './types';

/** The stun grenade stood in the right hand, fingers round the can. */
export const flash: Grip = {
  hip: [0.14, -0.13, -0.42],
  aim: [0.14, -0.13, -0.42],
  kick: 0,
  object: { at: [0, 0, 0], turn: [0, 1.57, 0], size: 0.65 },
  right: {
    wrist: [0.0676, 0.0093, 0.111], fingers: [-0.2, 0.11, -0.97], palm: [-1, 0, 0.09], curl: 0.8,
    middle: [0.04, 1.11, 0.44], ring: [-0.15, 1.27, 0.79], pink: [-0.09, 1.57, 0.74],
    point: [[-0.49, -0.23, -0.84], [-0.99, -0.02, 0.1], [-0.8, 0, 0.6]],
    thumb: [[-0.55, 0.34, -0.76], [-0.75, -0.07, -0.65], [-0.65, -0.49, -0.58]],
  },
};
