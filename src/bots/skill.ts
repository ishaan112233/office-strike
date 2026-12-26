/** Everything that makes one difficulty different from another. Add a difficulty in `content/difficulties`. */
export interface Skill {
  id: string;
  name: string;
  /** how long an enemy must be in view before the bot shoots */
  reactionSec: number;
  viewDistance: number;
  fovDeg: number;
  hearDistance: number;
  /** fastest the view turns, radians per second */
  turnRate: number;
  /** aim error when a target is first taken up, and what it settles to, in radians */
  aimError: number;
  aimSettled: number;
  settleSec: number;
  /** share of bullet drop and target movement the bot allows for, 0..1 */
  lead: number;
  /** share of a gun's recoil the bot pulls back against, 0..1, as a player learns to */
  recoilControl: number;
  /** how often it goes for the head */
  headShare: number;
  /** shots in one burst, and the pause after it */
  burst: [number, number];
  pauseSec: [number, number];
  /** how often it side-steps and crouches while shooting, 0..1 */
  strafe: number;
  crouch: number;
  /** chance to use a grenade or a throwable when a good moment comes */
  grenadeChance: number;
  itemChance: number;
  /** runs from grenades it can see */
  dodges: boolean;
  /** backs away from a fight when hurt */
  careful: boolean;
}
