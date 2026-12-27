import type { Skill } from '../../bots/skill';

export const medium: Skill = {
  id: 'medium', name: 'Medium',
  // it sees and hears from as far as before, but holds fire until someone is this close
  fireRange: 25, scopeReach: 3, answerSec: 3,
  reactionSec: 1, viewDistance: 90, fovDeg: 100, hearDistance: 60, turnRate: 2.3,
  aimError: 0.154, aimSettled: 0.042, settleSec: 1.55, lead: 0.24, headShare: 0.03, recoilControl: 0.24,
  burst: [2, 3], pauseSec: [0.5, 1], strafe: 0.24, crouch: 0.06,
  grenadeChance: 0.12, itemChance: 0.09, dodges: false, careful: false,
};
