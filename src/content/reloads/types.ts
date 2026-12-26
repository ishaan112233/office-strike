/**
 * A reload animation, as plain data. Places are in gun space, in metres: the trigger hand's grip is at
 * the origin, the barrel points to -Z, up is +Y and the right hand side is +X.
 */
export type Triple = readonly [number, number, number];

/** a moment in a reload: `at` runs from 0 to 1 over the weapon's `reloadSec` */
export interface Moment { at: number }

/** where something is, measured from where it rests. Turns are in radians about X, Y and Z. */
export interface MoveKey extends Moment {
  move?: Triple;
  turn?: Triple;
  /** not drawn from this moment until the next one */
  hidden?: boolean;
}

/** where a hand is. Anything left out is as the hand rests on the gun. */
export interface HandKey extends Moment {
  wrist?: Triple;
  /** which way the fingers point, and which way the palm faces */
  fingers?: Triple;
  palm?: Triple;
  /** how far the fingers close, in radians a joint */
  curl?: number;
  /** name of a part track: `wrist` is then measured from the middle of that part, and follows it */
  on?: string;
}

export interface PartTrack {
  name: string;
  /** which parts of the gun file move together */
  nodes: RegExp;
  /** for a part the file keeps away from the gun, such as a loose magazine: where its middle belongs */
  seat?: Triple;
  /** a spare: drawn only while a reload handles it */
  loose?: boolean;
  /** what `turn` goes round, measured from the middle of the part */
  pivot?: Triple;
  keys: MoveKey[];
}

export type FoleySound = 'magOut' | 'magIn' | 'rackBack' | 'rackForward' | 'boltOpen' | 'boltClose' | 'round';

export interface ReloadClip {
  /** the whole gun with both arms, moved from how it is held */
  gun: MoveKey[];
  parts: PartTrack[];
  left: HandKey[];
  /** left out: the right hand never leaves the grip */
  right?: HandKey[];
  sounds: readonly { at: number; play: FoleySound }[];
}
