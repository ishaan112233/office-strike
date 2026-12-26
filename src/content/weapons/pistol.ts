import type { WeaponDef } from '../../core/types';

export const pistol: WeaponDef = {
  id: 'pistol', name: 'Pistol', automatic: false, muzzleSpeed: 370, dragK: 0.0012, damage: 25,
  headMultiplier: 2.5, fireIntervalSec: 0.18, magSize: 12, reserve: 36, reloadSec: 1.6,
  zeroM: 25, sight: { kind: 'iron', fov: 58 },
  // a sharp flick up and a little to the side; tapping as fast as it fires lets the kicks pile up
  recoil: { pattern: [[1.6, 0.3], [1.6, -0.35], [1.7, 0.15], [1.6, -0.2]], repeatFrom: 0, vary: 0.2, holdSec: 0.2, recoverRate: 9, resetSec: 0.4 },
};
