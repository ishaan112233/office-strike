/**
 * The thumb stick: where the thumb is from the stick's middle, as movement. The direction is free; the
 * speeds are the keyboard's, so neither kind of player is faster.
 */
export interface Steer { moveX: number; moveZ: number; sprint: boolean }

/** share of the radius in the middle that does nothing */
export const DEAD = 0.18;
/** pushed this far, and forward, the player runs */
export const RUN_AT = 0.9;
/** either side of straight ahead */
export const RUN_ARC = (50 * Math.PI) / 180;

/** `dx` to the right and `dy` down, in screen pixels; `radius` is a full push */
export function steer(dx: number, dy: number, radius: number): Steer {
  const far = Math.hypot(dx, dy);
  if (far < radius * DEAD) return { moveX: 0, moveZ: 0, sprint: false };
  const moveX = dx / far;
  const moveZ = -dy / far;
  return { moveX, moveZ, sprint: far >= radius * RUN_AT && Math.abs(Math.atan2(moveX, moveZ)) <= RUN_ARC };
}
