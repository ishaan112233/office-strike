/** When a foot lands, and whether it is a walking or a running foot, from how far a player has moved. */
import { STRIDE_M, type Pace } from '../../content/sounds';
import { SPEED } from '../../core/constants';

const RUNNING_ABOVE = (SPEED.walk + SPEED.sprint) / 2;

export function createGait() {
  let walked = 0;
  let moving = 0;
  /** `moved` metres in the last `dt` seconds. Returns the pace of a footfall that lands now. */
  return (moved: number, dt: number): Pace | null => {
    if (moved <= 0) return null;
    walked += moved;
    moving += dt;
    const pace: Pace = walked / moving > RUNNING_ABOVE ? 'run' : 'walk';
    if (walked < STRIDE_M[pace]) return null;
    walked = 0;
    moving = 0;
    return pace;
  };
}
