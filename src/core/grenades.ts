/** Thrown grenades: flight under gravity, bouncing off the map, and going off after a fuse. */
import { EYE, GRAVITY, HEIGHT } from './constants';
import { faceNormal, segmentBox } from './hit';
import type { Box, PlayerId, Vec3 } from './types';

/** Everything a grenade may do when it goes off. New grenades need only this. */
export interface BurstContext {
  pos: Vec3;
  players: { id: PlayerId; feet: Vec3; eye: Vec3; chest: Vec3; yaw: number; pitch: number }[];
  clear(from: Vec3, to: Vec3): boolean;
  damage(id: PlayerId, amount: number): void;
  flash(id: PlayerId, seconds: number): void;
}
export interface GrenadeDef {
  id: string;
  name: string;
  perLife: number;
  fuseSec: number;
  throwSpeed: number;
  burst(context: BurstContext): void;
}
export interface Grenades { all(): GrenadeDef[]; get(id: string): GrenadeDef }
interface Live { id: number; owner: PlayerId; def: GrenadeDef; pos: Vec3; vel: Vec3; fuse: number }

const RESTITUTION = 0.45;
const FRICTION = 0.7;
const SKIN = 0.02;

function firstHit(from: Vec3, to: Vec3, boxes: Box[]): { t: number; box: Box } | null {
  let best: { t: number; box: Box } | null = null;
  for (const box of boxes) {
    const t = segmentBox(from, to, box);
    if (t !== null && (!best || t < best.t)) best = { t, box };
  }
  return best;
}

export const clearLine = (from: Vec3, to: Vec3, boxes: Box[]): boolean => !firstHit(from, to, boxes);

export function bodyPoints(feet: Vec3, crouched: boolean): { eye: Vec3; chest: Vec3 } {
  const height = crouched ? HEIGHT.crouch : HEIGHT.stand;
  return {
    eye: { ...feet, y: feet.y + (crouched ? EYE.crouch : EYE.stand) },
    chest: { ...feet, y: feet.y + height * 0.55 },
  };
}

export function createGrenades(boxes: Box[]) {
  let live: Live[] = [];
  let nextId = 1;

  function move(g: Live, dt: number): void {
    g.vel.y -= GRAVITY * dt;
    const to = { x: g.pos.x + g.vel.x * dt, y: g.pos.y + g.vel.y * dt, z: g.pos.z + g.vel.z * dt };
    const hit = firstHit(g.pos, to, boxes);
    if (!hit) {
      g.pos = to;
      return;
    }
    const at = { x: g.pos.x + (to.x - g.pos.x) * hit.t, y: g.pos.y + (to.y - g.pos.y) * hit.t, z: g.pos.z + (to.z - g.pos.z) * hit.t };
    const n = faceNormal(at, hit.box);
    const into = g.vel.x * n.x + g.vel.y * n.y + g.vel.z * n.z;
    for (const k of ['x', 'y', 'z'] as const) {
      const normalPart = into * n[k];
      g.vel[k] = (g.vel[k] - normalPart) * FRICTION - normalPart * RESTITUTION;
      g.pos[k] = at[k] + n[k] * SKIN;
    }
  }

  return {
    throw(owner: PlayerId, def: GrenadeDef, from: Vec3, dir: Vec3): void {
      const vel = { x: dir.x * def.throwSpeed, y: dir.y * def.throwSpeed, z: dir.z * def.throwSpeed };
      live.push({ id: nextId++, owner, def, pos: { ...from }, vel, fuse: def.fuseSec });
    },
    /** Moves every grenade, and returns the ones whose fuse ran out. */
    tick(dt: number): { owner: PlayerId; def: GrenadeDef; pos: Vec3 }[] {
      for (const g of live) {
        move(g, dt);
        g.fuse -= dt;
      }
      const done = live.filter((g) => g.fuse <= 1e-9);
      live = live.filter((g) => g.fuse > 1e-9);
      return done;
    },
    list: () => live.map((g) => ({ id: g.id, kind: g.def.id, pos: { ...g.pos } })),
  };
}
