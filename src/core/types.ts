export type PlayerId = string;
export type Vec3 = { x: number; y: number; z: number };

export interface InputCmd {
  seq: number;
  moveX: number; // +1 = right
  moveZ: number; // +1 = forward
  yaw: number; // 0 looks down -Z
  pitch: number; // + looks up
  sprint: boolean;
  crouch: boolean;
  fire: boolean;
  viewTimeMs: number; // match time the player was seeing
}

export interface Box { center: Vec3; size: Vec3 }
export interface MapDef { id: string; boxes: Box[]; spawns: Vec3[] }
export interface Body { pos: Vec3; velY: number; crouched: boolean } // pos = feet

export interface WeaponDef {
  id: string;
  muzzleSpeed: number;
  dragK: number;
  damage: number;
  headMultiplier: number;
  fireIntervalSec: number;
  magSize: number;
  reloadSec: number;
}

export interface PlayerSnapshot {
  id: PlayerId;
  name: string;
  teamId: string;
  pos: Vec3;
  velY: number;
  yaw: number;
  pitch: number;
  crouched: boolean;
  health: number;
  alive: boolean;
  ammo: number;
  kills: number;
  deaths: number;
  lastSeq: number;
}
export interface Snapshot { timeMs: number; remainingSec: number; players: PlayerSnapshot[] }

export type MatchEvent =
  | { type: 'kill'; killer: PlayerId; victim: PlayerId }
  | { type: 'hit'; by: PlayerId; on: PlayerId; damage: number }
  | { type: 'respawn'; id: PlayerId }
  | { type: 'matchEnd' };
