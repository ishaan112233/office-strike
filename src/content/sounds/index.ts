/** Which recording plays for what. It is plain data: the player is in src/client/sound. */
import { reloadSounds } from '../reloads';
import { BOUNCE_SOUND, BURST_SOUNDS, LAUNCH_SOUNDS, THROW_SOUND } from './grenades';
import { gunSound } from './guns';
import { LOOT_SOUND } from './loot';
import { DEFAULT_SURFACE, STEP_SOUNDS } from './steps';
import type { Sound } from './types';
import { weapons } from '../weapons';

export { BOUNCE_SOUND, BURST_SOUNDS, LAUNCH_SOUNDS, THROW_SOUND } from './grenades';
export { gunSound } from './guns';
export { LOOT_SOUND } from './loot';
export { DEFAULT_SURFACE, STEP_SOUNDS, STRIDE_M } from './steps';
export type { GunSound, Pace, Sound } from './types';

export const reloadFile = (name: string): string => `reload/${name}.wav`;

/** every file a match on this ground can play, to be fetched before the first one */
export function soundFiles(surface = DEFAULT_SURFACE): string[] {
  const steps = STEP_SOUNDS[surface] ?? STEP_SOUNDS[DEFAULT_SURFACE]!;
  const sounds: Sound[] = [
    ...weapons.all().flatMap((w) => [gunSound(w.id).near, gunSound(w.id).far]),
    ...Object.values(BURST_SOUNDS),
    ...Object.values(LAUNCH_SOUNDS),
    THROW_SOUND, BOUNCE_SOUND, LOOT_SOUND, steps.walk, steps.run,
  ];
  return [...new Set([...sounds.flatMap((s) => s.files), ...reloadSounds().map(reloadFile)])];
}
