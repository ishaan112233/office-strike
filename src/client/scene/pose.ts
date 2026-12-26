/** How long a runner keeps the gun up after a shot. */
const GUN_UP_SEC = 0.35;

/** A sprinting soldier carries the gun low, but brings it up to shoot. */
export const runsWithGunDown = (speed: number, sinceShotSec: number): boolean => speed > 4.5 && sinceShotSec > GUN_UP_SEC;
