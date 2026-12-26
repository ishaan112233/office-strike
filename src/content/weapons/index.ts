import { createRegistry } from '../../core/registry';
import type { WeaponDef } from '../../core/types';
import { pistol } from './pistol';
import { rifle } from './rifle';
import { sniper } from './sniper';

/** Add a weapon by registering it here. Every player carries all of them, on number keys in this order. */
export const weapons = createRegistry<WeaponDef>();
[rifle, sniper, pistol].forEach((w) => weapons.register(w));

/** the weapons a player may choose to have in hand at the start */
export const PRIMARY_IDS = [rifle.id, sniper.id];
