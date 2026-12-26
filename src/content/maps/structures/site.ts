/** What a building needs from the map it is put on. Any map that can add boxes can use these structures. */
import type { Vec3 } from '../../../core/types';
import type { PropId } from '../../props';

export interface Site {
  /** a box standing on `bottom` */
  add(kind: string, x: number, bottom: number, z: number, w: number, h: number, d: number, color?: number): void;
  prop(model: PropId, x: number, z: number, turn?: number, bottom?: number): void;
  crate(x: number, z: number, size?: number, bottom?: number): void;
}

/** A finished structure: a clear spot on every level, and the walk from outside up to the highest one. */
export interface Built { floors: Vec3[]; way: { x: number; z: number }[] }
