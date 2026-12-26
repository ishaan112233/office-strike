import { plain } from './plain';
import { pistol } from './pistol';
import { rifle } from './rifle';
import { sniper } from './sniper';
import type { ReloadClip } from './types';

/** Reload animations by weapon id. A new gun adds one file and one entry here. */
const CLIPS: Record<string, ReloadClip> = { rifle, sniper, pistol };

export const DEFAULT_RELOAD = plain;
export const reloadFor = (weapon: string): ReloadClip => CLIPS[weapon] ?? DEFAULT_RELOAD;
