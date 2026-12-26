import type { Skill } from '../../bots/skill';

export const medium: Skill = {
  id: 'medium', name: 'Medium',
  reactionSec: 0.7, viewDistance: 90, fovDeg: 100, hearDistance: 60, turnRate: 3.8,
  aimError: 0.11, aimSettled: 0.03, settleSec: 1.1, lead: 0.4, headShare: 0.05, recoilControl: 0.4,
  burst: [3, 5], pauseSec: [0.35, 0.7], strafe: 0.4, crouch: 0.1,
  grenadeChance: 0.2, itemChance: 0.15, dodges: false, careful: false,
};
