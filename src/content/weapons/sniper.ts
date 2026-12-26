import type { WeaponDef } from '../../core/types';

export const sniper: WeaponDef = {
  id: 'sniper', name: 'Sniper Rifle', automatic: false, muzzleSpeed: 850, dragK: 0.0005, damage: 80,
  headMultiplier: 3, fireIntervalSec: 1.2, magSize: 5, reserve: 20, reloadSec: 3,
  zeroM: 150, sight: { kind: 'scope', fov: 18 },
  // one heavy kick, settled long before the bolt is ready again
  recoil: { pattern: [[4, 0.5], [4, -0.5]], repeatFrom: 0, vary: 0.15, holdSec: 0.08, recoverRate: 5, resetSec: 1.5 },
};
