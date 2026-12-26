import type { Grip } from './types';

/** The right hand round the narrow of the stock, behind the trigger guard, with a finger on the trigger. */
export const sniper: Grip = {
  hip: [0.16, -0.18, -0.5],
  aim: [0, -0.11, -0.56],
  kick: 0.12,
  right: {
    wrist: [0.0562, 0.0536, 0.1861], fingers: [-0.18, -0.28, -0.94], palm: [-0.84, 0.54, 0.1], curl: 0.9,
    middle: [0.32, 1.11, 0.87], ring: [0.92, 1.1, 0.87], pink: [1.14, 1.11, 0.87],
    point: [[-0.24, -0.71, -0.66], [-0.77, 0.3, -0.57], [-0.9, 0.44, -0.03]],
    thumb: [[-0.83, 0.09, -0.55], [-0.81, 0.03, -0.59], [-0.39, -0.4, -0.83]],
  },
  left: {
    wrist: [-0.057, 0.0271, 0.0932], atSupport: true, fingers: [0.55, 0.1, -0.83], palm: [0.16, 0.99, -0.01], curl: 0.6,
    middle: [1.14, 1.57, 0.84], ring: [1.15, 0.8, 0.84], pink: [1.14, 0.66, 0.84],
    point: [[0.72, 0.29, 0.63], [0.07, 0.95, -0.31], [-0.74, 0.64, 0.2]],
    thumb: [[-0.7, 0.46, -0.55], [0.42, 0.35, -0.84], [0.98, -0.18, 0.07]],
  },
};
