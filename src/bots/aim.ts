/**
 * How a bot points its gun. It turns no faster than a hand could, starts off the mark and settles with
 * time, so how well it shoots comes from its skill and not from knowing where everyone is.
 */
import { zeroPitch } from '../core/ballistics';
import { GRAVITY } from '../core/constants';
import type { Vec3, WeaponDef } from '../core/types';
import { distance, wrap, yawTowards } from './senses';
import type { Skill } from './skill';

export interface Angles { yaw: number; pitch: number }
const JITTER_SEC = 0.3;
/** how far from the middle of a body a shot may be asked for and still count as on target */
const BODY_M = 0.45;

export const anglesTo = (from: Vec3, to: Vec3): Angles => ({
  yaw: yawTowards(from, to),
  pitch: Math.atan2(to.y - from.y, Math.hypot(to.x - from.x, to.z - from.z)),
});

export function createAim(skill: Skill, random: () => number) {
  let yaw = 0;
  let pitch = 0;
  const error = { yaw: 0, pitch: 0 };
  const jitter = { yaw: 0, pitch: 0 };
  let jitterLeft = 0;
  const within = (limit: number) => (random() * 2 - 1) * limit;

  return {
    get yaw() { return yaw; },
    get pitch() { return pitch; },
    face(angles: Angles): void {
      yaw = angles.yaw;
      pitch = angles.pitch;
    },
    /** a new target: the first moment is the least accurate */
    acquire(): void {
      const way = random() * Math.PI * 2;
      const size = skill.aimError * (0.5 + random() / 2);
      error.yaw = Math.cos(way) * size;
      error.pitch = Math.sin(way) * size * 0.6;
    },
    settle(dt: number): void {
      jitterLeft -= dt;
      if (jitterLeft <= 0) {
        jitterLeft = JITTER_SEC;
        jitter.yaw = within(skill.aimSettled);
        jitter.pitch = within(skill.aimSettled * 0.6);
      }
      const keep = Math.exp(-dt / skill.settleSec);
      error.yaw = jitter.yaw + (error.yaw - jitter.yaw) * keep;
      error.pitch = jitter.pitch + (error.pitch - jitter.pitch) * keep;
    },
    /** where to point to hit `at`, which is moving at `vel`: allows for bullet drop and lead, then misses by a bit */
    solve(eye: Vec3, at: Vec3, vel: Vec3, weapon: WeaponDef): Angles {
      const away = distance(eye, at);
      const flight = (away / weapon.muzzleSpeed) * skill.lead;
      const aimed = anglesTo(eye, {
        x: at.x + vel.x * flight,
        y: at.y + 0.5 * GRAVITY * flight * (away / weapon.muzzleSpeed),
        z: at.z + vel.z * flight,
      });
      // a target running across is harder to follow
      const across = Math.abs(vel.x * Math.cos(aimed.yaw) - vel.z * Math.sin(aimed.yaw));
      const worse = 1 + (across / 6) * (1.2 - skill.lead);
      // the gun already points up by its zero, so the view is aimed that much lower
      return { yaw: aimed.yaw + error.yaw * worse, pitch: aimed.pitch - zeroPitch(weapon) + error.pitch * worse };
    },
    turn(to: Angles, dt: number): void {
      const most = skill.turnRate * dt;
      const ease = Math.min(1, dt * 14);
      const clamp = (v: number) => Math.max(-most, Math.min(most, v));
      yaw = wrap(yaw + clamp(wrap(to.yaw - yaw) * ease));
      pitch += clamp((to.pitch - pitch) * ease);
    },
    /** is the gun near enough to where it was asked to point, for a target this far away? */
    on(to: Angles, away: number): boolean {
      const cone = Math.max(0.015, Math.atan(BODY_M / Math.max(away, 1)));
      return Math.abs(wrap(to.yaw - yaw)) < cone && Math.abs(to.pitch - pitch) < cone;
    },
  };
}
export type Aim = ReturnType<typeof createAim>;
