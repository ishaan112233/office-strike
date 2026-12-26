/**
 * Recoil: each shot pushes the view off the player's aim, and it settles back when the gun is quiet. It is
 * an offset added to that aim, so the middle of the screen and the next bullet always agree. It is pure,
 * so the screen and the bots feel the very same kick.
 */
import type { RecoilDef } from './types';

/** how fast a kick plays out, per second: quick enough to feel sharp, without the view jumping */
const SNAP_RATE = 40;
const RAD = Math.PI / 180;

export interface Turn { yaw: number; pitch: number }

/** a move against the offset uses it up first; returns the new offset and what is left of the move */
function cancel(offset: number, move: number): [number, number] {
  if (offset * move >= 0) return [offset, move];
  return Math.abs(move) <= Math.abs(offset) ? [offset + move, 0] : [0, move + offset];
}

export function createRecoil(random: () => number = Math.random) {
  let gun: RecoilDef | null = null;
  let yaw = 0;
  let pitch = 0;
  /** kicked, but not yet played out */
  let dueYaw = 0;
  let duePitch = 0;
  let shots = 0;
  let quiet = Infinity;

  return {
    /** what to add to the player's aim, in radians */
    get yaw() { return yaw; },
    get pitch() { return pitch; },
    /** one shot of `next` has been fired; `scale` shrinks the kick, as when aiming */
    kick(next: RecoilDef, scale = 1): void {
      if (next !== gun || quiet >= next.resetSec) shots = 0;
      gun = next;
      const { pattern, repeatFrom, vary } = next;
      const at = shots < pattern.length ? shots : repeatFrom + ((shots - repeatFrom) % (pattern.length - repeatFrom));
      const [up, right] = pattern[at]!;
      const size = scale * RAD * (1 + (random() * 2 - 1) * vary);
      duePitch += up * size;
      dueYaw -= right * size; // turning right lowers the yaw
      shots++;
      quiet = 0;
    },
    step(dt: number): void {
      if (!gun) return;
      quiet += dt;
      const share = 1 - Math.exp(-SNAP_RATE * dt);
      yaw += dueYaw * share;
      pitch += duePitch * share;
      dueYaw *= 1 - share;
      duePitch *= 1 - share;
      if (quiet <= gun.holdSec) return;
      const keep = Math.exp(-gun.recoverRate * dt);
      yaw *= keep;
      pitch *= keep;
    },
    /**
     * The player has moved their aim. Pulling against the kick takes it away first, so that settling does
     * not then drag the view past the mark. Returns the part of the move that is left for the aim itself.
     */
    counter(move: Turn): Turn {
      const [newYaw, restYaw] = cancel(yaw, move.yaw);
      const [newPitch, restPitch] = cancel(pitch, move.pitch);
      yaw = newYaw;
      pitch = newPitch;
      return { yaw: restYaw, pitch: restPitch };
    },
    reset(): void {
      yaw = pitch = dueYaw = duePitch = shots = 0;
      quiet = Infinity;
    },
  };
}
export type Recoil = ReturnType<typeof createRecoil>;
