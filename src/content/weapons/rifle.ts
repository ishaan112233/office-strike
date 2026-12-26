import type { WeaponDef } from '../../core/types';

export const rifle: WeaponDef = {
  id: 'rifle', name: 'Assault Rifle', automatic: true, muzzleSpeed: 880, dragK: 0.0008, damage: 30, headMultiplier: 3,
  fireIntervalSec: 0.1, magSize: 30, reserve: 90, reloadSec: 2.5,
  zeroM: 100, sight: { kind: 'dot', fov: 58 },
  recoil: {
    // climbs for ten shots, leaning right and then left, and from there weaves almost level
    pattern: [
      [0.55, 0], [0.75, 0.05], [0.75, -0.05], [0.7, 0.1], [0.65, 0.2], [0.6, 0.25], [0.55, 0.15], [0.45, -0.1], [0.4, -0.25], [0.35, -0.3],
      [0.15, -0.3], [0.1, -0.15], [0.1, 0.15], [0.15, 0.3], [0.1, 0.3], [0.1, 0.15], [0.15, -0.15], [0.1, -0.3],
    ],
    repeatFrom: 10, vary: 0.15, holdSec: 0.13, recoverRate: 7, resetSec: 0.35,
  },
};
