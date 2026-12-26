import { FIRING_HOLD_SEC, SPEED, SPRINT_SLOW } from '../../core/constants';

/**
 * Midway between a sprint while firing and one while aiming: the first still looks like running, the
 * second like jogging. A measured speed is never exact, so it must not sit on either of them.
 */
const RUN_SPEED = (SPEED.sprint * (SPRINT_SLOW.fire + SPRINT_SLOW.aim)) / 2;

export const isRunning = (speed: number): boolean => speed > RUN_SPEED;

/** how far the gun in my own hands turns aside on the run. Running is the normal pace, so only a hint */
export const RUN_TURN_RAD = 0.15;

/** A sprinting soldier carries the gun low, but brings it up to shoot. */
export const runsWithGunDown = (speed: number, sinceShotSec: number): boolean => isRunning(speed) && sinceShotSec > FIRING_HOLD_SEC;
