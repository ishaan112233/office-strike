/**
 * How the first person hands hold one thing, as plain data. Places are in gun space, in metres: the
 * thing's grip is at the origin, forward is -Z, up is +Y and the right hand side is +X.
 */
import type { Triple } from '../reloads/types';

/** where the three parts of a finger point, from the knuckle to the tip */
export type Bones = readonly [Triple, Triple, Triple];

export interface HandGrip {
  wrist: Triple;
  /** which way the hand points, and which way the palm faces */
  fingers: Triple;
  palm: Triple;
  /** how far the finger joints close beyond how they rest, in radians a joint */
  curl: number;
  /** the three joints of a finger that closes differently from the rest */
  middle?: Triple;
  ring?: Triple;
  pink?: Triple;
  /** the first finger and the thumb placed exactly, such as on a trigger */
  point?: Bones;
  thumb?: Bones;
  /** `wrist` is measured from where the front hand holds this gun, not from the trigger grip */
  atSupport?: boolean;
}

export interface Grip {
  /**
   * where the grip is in view, from the hip and aiming, and how far a shot throws it back. A gun with a
   * sight line (`GUNS` in client/scene/assets.ts) takes only the last number of `aim`, its distance: the
   * other two come from the sight line, so that the sights sit on the middle of the screen
   */
  hip: Triple;
  aim: Triple;
  kick: number;
  right: HandGrip;
  /** left out: the left hand stays out of sight until a reload calls for it */
  left?: HandGrip;
  /** for a thing that is not a gun: where its middle sits in the hand, how it is turned, and its size */
  object?: { at: Triple; turn: Triple; size: number };
}
