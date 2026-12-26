/**
 * The path of the menu camera: a ring round the middle of a map, high enough to look over it. Worked out
 * from the map's own boxes, so a new map needs nothing extra.
 */
import type { Box } from '../../core/types';

export interface Orbit { radius: number; height: number }

/** kept free at the sides of the camera, and above and below it */
const BESIDE_M = 3;
const OVER_M = 0.8;
/** tried in this order, nearest to the usual ring first; higher only when no ring is free */
const RADII = [62, 56, 68, 50, 74, 44, 80];
const HEIGHTS = [17, 24, 32, 42];

/** how near a ring round the origin comes to a box, seen from above */
function gap({ center, size }: Box, radius: number): number {
  const near = Math.hypot(Math.max(0, Math.abs(center.x) - size.x / 2), Math.max(0, Math.abs(center.z) - size.z / 2));
  const far = Math.hypot(Math.abs(center.x) + size.x / 2, Math.abs(center.z) + size.z / 2);
  return Math.max(0, near - radius, radius - far);
}

export const inTheWay = (b: Box, { radius, height }: Orbit): boolean =>
  Math.abs(b.center.y - height) < b.size.y / 2 + OVER_M && gap(b, radius) < BESIDE_M;

export function findOrbit(boxes: Box[]): Orbit {
  for (const height of HEIGHTS) {
    for (const radius of RADII) {
      if (!boxes.some((b) => inTheWay(b, { radius, height }))) return { radius, height };
    }
  }
  const top = Math.max(0, ...boxes.map((b) => b.center.y + b.size.y / 2));
  return { radius: RADII[0]!, height: top + BESIDE_M };
}
