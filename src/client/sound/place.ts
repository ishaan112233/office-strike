/** How a sound at a place reaches the listener: loudness, side, dullness and lateness. */
import type { Vec3 } from '../../core/types';

export interface Listener { x: number; z: number; yaw: number }

const SPEED_OF_SOUND = 340;
const MAX_DELAY = 0.6;
/** a gunshot turns from its near recording into its far one between these distances */
const FAR_FROM = 18;
const FAR_AT = 55;

/** `reach` is the distance in metres at which the sound has half its loudness. */
export function place(pos: Vec3, me: Listener, reach: number) {
  const dx = pos.x - me.x;
  const dz = pos.z - me.z;
  const distance = Math.hypot(dx, dz);
  const pan = distance < 1 ? 0 : (dx * Math.cos(me.yaw) - dz * Math.sin(me.yaw)) / distance;
  const past = Math.min(1, Math.max(0, (distance - FAR_FROM) / (FAR_AT - FAR_FROM)));
  return {
    distance,
    pan,
    gain: 1 / (1 + distance / reach),
    /** the air takes the high notes first */
    cutoff: Math.max(700, 20000 / (1 + distance / 9)),
    delay: Math.min(distance / SPEED_OF_SOUND, MAX_DELAY),
    farness: past * past * (3 - 2 * past),
  };
}
