/** Shared pieces for building maps in code from a fixed seed, so every browser gets the same map. */
import type { Box, Decor, Vec3 } from '../../core/types';

export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createBuilder(seed: number) {
  const boxes: Box[] = [];
  const spawns: Vec3[] = [];
  const decor: Decor[] = [];
  const random = seeded(seed);
  const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)]!;

  /** a box standing on `bottom` */
  const add = (kind: string, x: number, bottom: number, z: number, w: number, h: number, d: number, color?: number) =>
    boxes.push({ kind, color, center: { x, y: bottom + h / 2, z }, size: { x: w, y: h, z: d } });

  return {
    boxes, spawns, decor, random, pick, add,
    crate: (x: number, z: number, size = 1.2, bottom = 0) => add('crate', x, bottom, z, size, size, size),
    barrel: (x: number, z: number) => add('barrel', x, 0, z, 0.8, 1.15, 0.8, pick([0xc0392b, 0x2471a3, 0xd4ac0d])),
    /** steps a player walks up, climbing towards +x and ending at `x` */
    stairs(x: number, z: number, height: number, width = 1.6): void {
      const steps = Math.ceil(height / 0.32);
      for (let i = 0; i < steps; i++) add('stairs', x - (steps - 1 - i) * 0.55, 0, z, 0.55, ((i + 1) * height) / steps, width);
    },
    /** ground and a wall around the edge that nobody can get over */
    arena(half: number, ground: string, wall: string): void {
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
