import { stepBullet, type Projectile } from './ballistics';
import { EYE, MATCH_SEC, MAX_HEALTH, MAX_REWIND_MS, RESPAWN_SEC } from './constants';
import { createHistory } from './history';
import { segmentBox, segmentPlayer } from './hit';
import { isSprinting, type Mover } from './movement';
import { pickSpawn } from './spawn';
import type { Body, InputCmd, MapDef, MatchEvent, PlayerId, Snapshot, Vec3, WeaponDef } from './types';

const INPUT_QUEUE_MAX = 6;
/** Above this backlog a player may use saved-up ticks to catch up. */
const INPUT_BACKLOG = 2;
const BULLET_LIFE_SEC = 3;

interface Player {
  id: PlayerId;
  name: string;
  body: Body;
  yaw: number;
  pitch: number;
  health: number;
  alive: boolean;
  ammo: number;
  cooldown: number;
  reloadLeft: number;
  respawnLeft: number;
  kills: number;
  deaths: number;
  lastSeq: number;
  queuedSeq: number;
  credit: number; // one per tick, spent per input, so nobody moves faster than time
  queue: InputCmd[];
  history: ReturnType<typeof createHistory>;
}
interface Bullet extends Projectile { owner: PlayerId; rewindMs: number; age: number }

export interface MatchOptions { map: MapDef; mover: Mover; weapon: WeaponDef }
export type Match = ReturnType<typeof createMatch>;

export function createMatch({ map, mover, weapon }: MatchOptions) {
  const players = new Map<PlayerId, Player>();
  let bullets: Bullet[] = [];
  let timeMs = 0;
  let ended = false;

  const enemiesOf = (id: PlayerId): Vec3[] =>
    [...players.values()].filter((p) => p.alive && p.id !== id).map((p) => p.body.pos);

  function spawn(p: Player): void {
    p.body = { pos: pickSpawn(map.spawns, enemiesOf(p.id)), velY: 0, crouched: false };
    p.health = MAX_HEALTH;
    p.alive = true;
    p.ammo = weapon.magSize;
    p.cooldown = 0;
    p.reloadLeft = 0;
    p.history.clear();
    p.history.push({ timeMs, pos: p.body.pos, crouched: false });
  }

  function fire(p: Player, cmd: InputCmd): void {
    const cos = Math.cos(cmd.pitch);
    const dir = { x: -Math.sin(cmd.yaw) * cos, y: Math.sin(cmd.pitch), z: -Math.cos(cmd.yaw) * cos };
    const speed = weapon.muzzleSpeed;
    bullets.push({
      owner: p.id,
      pos: { x: p.body.pos.x, y: p.body.pos.y + (p.body.crouched ? EYE.crouch : EYE.stand), z: p.body.pos.z },
      vel: { x: dir.x * speed, y: dir.y * speed, z: dir.z * speed },
      rewindMs: Math.min(MAX_REWIND_MS, Math.max(0, timeMs - cmd.viewTimeMs)),
      age: 0,
    });
    p.ammo--;
    p.cooldown += weapon.fireIntervalSec;
    if (p.ammo === 0) p.reloadLeft = weapon.reloadSec;
  }

  function updatePlayer(p: Player, dt: number, events: MatchEvent[]): void {
    p.credit = Math.min(INPUT_QUEUE_MAX, p.credit + 1);
    const count = Math.min(p.queue.length > INPUT_BACKLOG ? 2 : 1, p.credit);
    const cmds = p.queue.splice(0, count);
    p.credit -= cmds.length;
    const cmd = cmds.at(-1);
    if (cmd) p.lastSeq = cmd.seq;
    const shot = cmds.find((c) => c.fire && !isSprinting(c));
    if (!p.alive) {
      p.respawnLeft -= dt;
      if (p.respawnLeft <= 1e-9) {
        spawn(p);
        events.push({ type: 'respawn', id: p.id });
      }
      return;
    }
    p.cooldown = Math.max(shot ? -1e-9 : 0, p.cooldown - dt);
    if (p.reloadLeft > 0) {
      p.reloadLeft -= dt;
      if (p.reloadLeft <= 1e-9) p.ammo = weapon.magSize;
    }
    for (const c of cmds) {
      p.yaw = c.yaw;
      p.pitch = c.pitch;
      p.body = mover.step(p.body, c, dt);
    }
    p.history.push({ timeMs, pos: p.body.pos, crouched: p.body.crouched });
    if (shot && p.ammo > 0 && p.cooldown <= 1e-9) fire(p, shot);
  }

  function damage(target: Player, by: PlayerId, amount: number, events: MatchEvent[]): void {
    target.health = Math.max(0, target.health - amount);
    events.push({ type: 'hit', by, on: target.id, damage: amount });
    if (target.health > 0) return;
    target.alive = false;
    target.deaths++;
    target.respawnLeft = RESPAWN_SEC;
    const killer = players.get(by);
    if (killer) killer.kills++;
    events.push({ type: 'kill', killer: by, victim: target.id });
  }

  /** Moves a bullet one tick. Returns false when it is used up. */
  function updateBullet(b: Bullet, dt: number, events: MatchEvent[]): boolean {
    const next = stepBullet(b, weapon.dragK, dt);
    let nearest = Infinity;
    for (const box of map.boxes) nearest = Math.min(nearest, segmentBox(b.pos, next.pos, box) ?? Infinity);
    let victim: { player: Player; head: boolean } | undefined;
    for (const p of players.values()) {
      if (!p.alive || p.id === b.owner) continue;
      const pose = p.history.at(timeMs - b.rewindMs);
      const hit = pose && segmentPlayer(b.pos, next.pos, pose.pos, pose.crouched);
      if (hit && hit.t < nearest) {
        nearest = hit.t;
        victim = { player: p, head: hit.head };
      }
    }
    if (victim) damage(victim.player, b.owner, weapon.damage * (victim.head ? weapon.headMultiplier : 1), events);
    if (nearest !== Infinity) return false;
    b.pos = next.pos;
    b.vel = next.vel;
    b.age += dt;
    return b.age < BULLET_LIFE_SEC;
  }

  return {
    addPlayer(id: PlayerId, name: string): void {
      if (players.has(id)) return;
      const p: Player = {
        id, name, body: { pos: { x: 0, y: 0, z: 0 }, velY: 0, crouched: false }, yaw: 0, pitch: 0, health: 0,
        alive: false, ammo: 0, cooldown: 0, reloadLeft: 0, respawnLeft: 0, kills: 0, deaths: 0, lastSeq: 0,
        queuedSeq: 0, credit: 0, queue: [], history: createHistory(),
      };
      spawn(p);
      players.set(id, p);
    },
    removePlayer(id: PlayerId): void {
      players.delete(id);
    },
    applyInput(id: PlayerId, cmd: InputCmd): void {
      const p = players.get(id);
      if (!p || cmd.seq <= p.queuedSeq) return;
      p.queuedSeq = cmd.seq;
      p.queue.push(cmd);
      if (p.queue.length > INPUT_QUEUE_MAX) p.queue.shift();
    },
    tick(dt: number): MatchEvent[] {
      const events: MatchEvent[] = [];
      if (ended) return events;
      timeMs += dt * 1000;
      for (const p of players.values()) updatePlayer(p, dt, events);
      bullets = bullets.filter((b) => updateBullet(b, dt, events));
      if (timeMs >= MATCH_SEC * 1000 - 1e-6) {
        ended = true;
        events.push({ type: 'matchEnd' });
      }
      return events;
    },
    snapshot(): Snapshot {
      return {
        timeMs,
        remainingSec: Math.max(0, MATCH_SEC - timeMs / 1000),
        players: [...players.values()].map((p) => ({
          id: p.id, name: p.name, teamId: p.id, pos: p.body.pos, velY: p.body.velY, yaw: p.yaw, pitch: p.pitch,
          crouched: p.body.crouched, health: p.health, alive: p.alive, ammo: p.ammo, kills: p.kills,
          deaths: p.deaths, lastSeq: p.lastSeq,
        })),
      };
    },
  };
}
