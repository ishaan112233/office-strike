import { createRegistry } from '../../core/registry';
import type { WeaponDef } from '../../core/types';
import { pistol } from './pistol';
import { rifle } from './rifle';
import { sniper } from './sniper';

/** Add a weapon by registering it here. The core does not change. */
export const weapons = createRegistry<WeaponDef>();
[rifle, sniper, pistol].forEach((w) => weapons.register(w));

export const PRIMARY_IDS = [rifle.id, sniper.id];
