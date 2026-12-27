import type { Skill } from '../../bots/skill';

export const high: Skill = {
  id: 'high', name: 'High',
  reactionSec: 0.33, viewDistance: 150, fovDeg: 125, hearDistance: 100, turnRate: 7,
  fireRange: Infinity, scopeReach: 1, answerSec: 0, // shoots at anything it sees
  aimError: 0.055, aimSettled: 0.01, settleSec: 0.5, lead: 1, headShare: 0.3, recoilControl: 0.75,
  burst: [4, 8], pauseSec: [0.15, 0.35], strafe: 0.85, crouch: 0.25,
  grenadeChance: 0.65, itemChance: 0.35, dodges: true, careful: true,
};
