import { FIRING_HOLD_SEC, SPEED, SPRINT_SLOW } from '../../core/constants';

/**
 * Midway between the two slowed sprints: slowed by firing still looks like running, slowed by aiming
 * looks like jogging. A measured speed is never exact, so it must not sit on either of them.
 */
const RUN_SPEED = (SPEED.sprint * (SPRINT_SLOW.fire + SPRINT_SLOW.aim)) / 2;

export const isRunning = (speed: number): boolean => speed > RUN_SPEED;

/** A sprinting soldier carries the gun low, but brings it up to shoot. */
export const runsWithGunDown = (speed: number, sinceShotSec: number): boolean => isRunning(speed) && sinceShotSec > FIRING_HOLD_SEC;
