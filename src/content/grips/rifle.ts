import type { Grip } from './types';

/** The right hand round the pistol grip with a finger on the trigger, the left under the handguard. */
export const rifle: Grip = {
  hip: [0.2, -0.17, -0.46],
  aim: [0, -0.125, -0.56],
  kick: 0.05,
  right: {
    wrist: [0.06, 0.0295, 0.1056], fingers: [-0.24, -0.22, -0.95], palm: [-0.98, 0.1, 0.17], curl: 0.9,
    middle: [0.32, 1.33, 0.45], ring: [-0.07, 1.08, 0.45], pink: [-0.09, 1.6, 0.45],
    point: [[0.2, 0.2, -0.96], [-0.94, 0.01, -0.33], [-0.88, 0, 0.48]],
    thumb: [[-0.83, -0.4, -0.38], [-0.65, 0.22, -0.73], [-0.1, 0.09, -0.99]],
  },
  left: {
    wrist: [-0.0635, 0.0227, 0.1133], atSupport: true, fingers: [0.57, 0.31, -0.76], palm: [0.18, 0.98, 0], curl: 0.6,
    middle: [0.8, 1.41, 0.91], ring: [0.98, 0.99, 0.92], pink: [1.14, 0.98, 0.92],
    point: [[0.6, -0.1, 0.8], [0.28, 0.96, 0], [0.15, 0.42, -0.9]],
    thumb: [[-0.38, 0.52, -0.77], [0.15, 0.31, -0.94], [0.98, -0.1, -0.2]],
  },
};
