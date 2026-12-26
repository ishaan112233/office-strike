/** The ground everything stays on: the largest box of the map. */
import type { Box, Vec3 } from './types';

/** Returns a function that brings a position back over the floor, keeping `margin` from the edge. */
export function createArena(boxes: Box[]): (pos: Vec3, margin: number) => Vec3 {
  const floor = boxes.reduce((a, b) => (b.size.x * b.size.z > a.size.x * a.size.z ? b : a));
  const within = (value: number, centre: number, size: number, margin: number) => {
    const reach = size / 2 - margin;
    return Math.min(centre + reach, Math.max(centre - reach, value));
  };
  return (pos, margin) => ({
    x: within(pos.x, floor.center.x, floor.size.x, margin),
    y: pos.y,
    z: within(pos.z, floor.center.z, floor.size.z, margin),
  });
}
