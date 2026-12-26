import type { Triple } from '../../../content/reloads/types';

/** The line the eye looks along when aiming a gun: metres right of and above its grip. */
export interface SightLine { x: number; y: number }

/**
 * Where the gun is held while aiming. Its sight line is brought to the middle of the view, which is where
 * the shots go; the grip file only says how near the eye the gun comes. Without a sight line, the grip's
 * own pose is used.
 */
export const aimPose = (grip: { aim: Triple }, sight?: SightLine): Triple => (sight ? [-sight.x, -sight.y, grip.aim[2]] : grip.aim);
