/** Finding the angle for a throw, by trying a few with the same flight the game uses. */
import { aimDir } from '../core/aim';
import type { Vec3 } from '../core/types';
import type { Angles } from './aim';
import { distance, yawTowards } from './senses';

const PITCHES = [-0.1, 0, 0.1, 0.2, 0.3, 0.42, 0.55, 0.7, 0.85, 1];

/**
 * The angle that brings a throw closest to `at`, or null when none comes within `good`.
 * `anywhere` counts the whole flight (something that hits); otherwise only where it ends (something that goes off).
 */
export function aimLob(fly: (dir: Vec3) => Vec3[], from: Vec3, at: Vec3, good: number, anywhere: boolean): Angles | null {
  const yaw = yawTowards(from, at);
  let best: Angles | null = null;
  let closest = good;
  for (const pitch of PITCHES) {
    const path = fly(aimDir({ yaw, pitch }));
    const miss = anywhere ? Math.min(...path.map((p) => distance(p, at))) : distance(path.at(-1)!, at);
    if (miss <= closest) {
      closest = miss;
      best = { yaw, pitch };
    }
  }
  return best;
}
