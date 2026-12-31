/** A new grenade adds its bang here, by its id. The throw and the bounce are the same for all. */
import { takes, type Sound } from './types';

export const BURST_SOUNDS: Record<string, Sound> = {
  frag: { files: ['grenades/frag.mp3'], gain: 1 },
  flash: { files: ['grenades/flash.mp3'], gain: 0.9 },
  bazooka: { files: ['grenades/frag.mp3'], gain: 1 },
};
/** what leaves with a noise of its own, in place of the pin and the arm */
export const LAUNCH_SOUNDS: Record<string, Sound> = { bazooka: { files: ['grenades/bazooka-launch.mp3'], gain: 0.9 } };
/** the pin, the spoon and the arm going past */
export const THROW_SOUND: Sound = { files: ['grenades/throw.mp3'], gain: 0.6 };
export const BOUNCE_SOUND: Sound = { files: takes('grenades/bounce', 3), gain: 0.55 };
