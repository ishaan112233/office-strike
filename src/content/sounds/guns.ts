/** A gun by its weapon id. A new gun adds its recordings and one entry here. */
import { takes, type GunSound } from './types';

const gun = (id: string, near: number, far: number, gain: number): GunSound => ({
  near: { files: takes(`guns/${id}-shot`, near), gain },
  far: { files: takes(`guns/${id}-far`, far), gain },
});

const rifle = gun('rifle', 4, 3, 0.6);
const GUN_SOUNDS: Record<string, GunSound> = { rifle, sniper: gun('sniper', 3, 2, 0.95), pistol: gun('pistol', 3, 2, 0.55) };

/** a gun with no sound of its own yet borrows the rifle's */
export const gunSound = (weapon: string): GunSound => GUN_SOUNDS[weapon] ?? rifle;
