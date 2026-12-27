/**
 * A behaviour is one thing a bot may be doing. Each tick of thought, every behaviour says how much it wants
 * to act, and the most eager one makes the plan. To teach bots something new, write one and add it to
 * `index.ts`; nothing else changes.
 */
import type { PlayerId, PlayerSnapshot, Snapshot, Vec3, WeaponDef } from '../../core/types';
import type { Memory } from '../senses';
import type { Skill } from '../skill';

/** what one bot can tell about its own position */
export interface Situation {
  me: PlayerSnapshot;
  snap: Snapshot;
  now: number;
  skill: Skill;
  memory: Memory;
  random: () => number;
  weapons: WeaponDef[];
  /** started with the scoped gun, so this one takes long shots */
  marksman: boolean;
  /** gun slots it has found to be out of rounds */
  empty: ReadonlySet<number>;
  /** nothing left to walk */
  idle: boolean;
  /** places worth going to */
  places: { spawns: Vec3[]; high: Vec3[] };
  /** can it walk straight there without bumping into anything or falling? */
  straight(to: Vec3): boolean;
}

export interface Lob { kind: 'grenade' | 'item'; id: string; at: Vec3 }

/** what a bot means to do until it next thinks */
export interface Plan {
  /** walk here, finding the way */
  goTo?: Vec3;
  /** or side-step in this direction */
  step?: { x: number; z: number };
  /** shoot at this enemy, who is in view */
  target?: PlayerId;
  /** otherwise look at this point */
  look?: Vec3;
  /** gun to hold */
  slot?: number;
  crouch?: boolean;
  reload?: boolean;
  use?: boolean;
  lob?: Lob;
}

export interface Behaviour {
  id: string;
  /** 0 means it has nothing to do; the highest number wins */
  urge(s: Situation): number;
  act(s: Situation): Plan;
}
