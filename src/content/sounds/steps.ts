/** Footsteps by what the ground is made of (`surface` in the map file). A new ground adds one line. */
import { takes, type Pace, type Sound } from './types';

const ground = (name: string): Record<Pace, Sound> => ({
  walk: { files: takes(`steps/${name}-walk`, 5), gain: 0.2 },
  run: { files: takes(`steps/${name}-run`, 6), gain: 0.325 },
});

export const DEFAULT_SURFACE = 'concrete';
export const STEP_SOUNDS: Record<string, Record<Pace, Sound>> = {
  concrete: ground('concrete'),
  gravel: ground('gravel'),
  metal: ground('metal'),
};
/** metres between two footfalls: short steps walking, long ones running */
export const STRIDE_M: Record<Pace, number> = { walk: 1.6, run: 2.6 };
