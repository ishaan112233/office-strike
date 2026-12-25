/** Shared pieces for building maps in code from a fixed seed, so every browser gets the same map. */
import type { Box, Decor, Prop, Vec3 } from '../../core/types';
import { PROPS, type PropId } from '../props';

export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Places real objects: the drawing goes in `props`, the collision boxes in `boxes`. `turn` is in quarter turns, and 0 lies along x. */
export const placer = (boxes: Box[], props: Prop[], edge: () => number) => (model: PropId, x: number, z: number, turn = 0, bottom = 0): void => {
  if (Math.max(Math.abs(x), Math.abs(z)) > edge() - 4) return; // it would stick through the outer wall
  props.push({ model, pos: { x, y: bottom, z }, turn });
  const [cos, sin] = [[1, 0], [0, 1], [-1, 0], [0, -1]][turn % 4]!;
  for (const s of PROPS[model].solids) {
    const [w, d] = turn % 2 ? [s.d, s.w] : [s.w, s.d];
    const at = { x: x + s.x * cos! + s.z * sin!, y: bottom + s.bottom + s.h / 2, z: z - s.x * sin! + s.z * cos! };
    boxes.push({ kind: 'prop', hidden: true, center: at, size: { x: w, y: s.h, z: d } });
  }
};

export function createBuilder(seed: number) {
  const boxes: Box[] = [];
  const spawns: Vec3[] = [];
  const decor: Decor[] = [];
  const props: Prop[] = [];
  const random = seeded(seed);
  const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)]!;

  /** a box standing on `bottom` */
  const add = (kind: string, x: number, bottom: number, z: number, w: number, h: number, d: number, color?: number) =>
    boxes.push({ kind, color, center: { x, y: bottom + h / 2, z }, size: { x: w, y: h, z: d } });

  let limit = Infinity; // half the arena, once there is one
  const prop = placer(boxes, props, () => limit);

  return {
    boxes, spawns, decor, props, prop, random, pick, add,
    crate: (x: number, z: number, size = 1.2, bottom = 0) => add('crate', x, bottom, z, size, size, size),
    /** steps a player walks up from `bottom`, climbing towards +x and ending at `x` */
    stairs(x: number, z: number, height: number, width = 1.6, bottom = 0): void {
      const steps = Math.ceil(height / 0.32);
      for (let i = 0; i < steps; i++) add('stairs', x - (steps - 1 - i) * 0.55, bottom, z, 0.55, ((i + 1) * height) / steps, width);
    },
    /** ground and a wall around the edge that nobody can get over */
    arena(half: number, ground: string, wall: string): void {
      limit = half;
      add(ground, 0, -1, 0, half * 2, 1, half * 2);
      for (const side of [-1, 1]) {
        add(wall, 0, 0, side * half, half * 2, 2.4, 0.4);
        add(wall, side * half, 0, 0, 0.4, 2.4, half * 2);
      }
    },
    decorate: (kind: string, x: number, y: number, z: number, size: number, turn = 0) => decor.push({ kind, pos: { x, y, z }, size, turn }),
  };
}
export type Builder = ReturnType<typeof createBuilder>;
