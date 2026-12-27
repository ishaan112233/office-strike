/** Nothing to react to: go somewhere else in the map, now and then up high to watch for a while. */
import type { Vec3 } from '../../core/types';
import { distance } from '../senses';
import { gunFor, halfEmpty } from './guns';
import type { Behaviour, Situation } from './types';

const HIGH_SHARE = 0.2;
const NEAR_M = 20;
const FAR_M = 110;
const HIGH_M = 90;
const GOAL_SEC = 40;

export function roam(): Behaviour {
  let goal: Vec3 | null = null;
  let high = false;
  let pickedAt = 0;
  let watchUntil = 0;
  let glance = 0;
  let glanceUntil = 0;

  function pick({ me, places, random, now }: Situation): void {
    const within = (list: Vec3[], near: number, far: number) =>
      list.filter((p) => distance(me.pos, p) > near && distance(me.pos, p) < far);
    const up = random() < HIGH_SHARE ? within(places.high, 5, HIGH_M) : [];
    high = up.length > 0;
    const choices = high ? up : within(places.spawns, NEAR_M, FAR_M);
    const list = choices.length ? choices : places.spawns;
    goal = list[Math.floor(random() * list.length)]!;
    pickedAt = now;
  }

  return {
    id: 'roam',
    urge: () => 10,
    act(s) {
      if (s.now < watchUntil) {
        // look about from up here
        if (s.now >= glanceUntil) {
          glanceUntil = s.now + 0.8 + s.random();
          glance = s.random() * Math.PI * 2;
        }
        return {
          look: { x: s.me.pos.x - Math.sin(glance) * 20, y: s.me.pos.y + 0.5, z: s.me.pos.z - Math.cos(glance) * 20 },
          slot: gunFor(s, 100),
          crouch: true,
        };
      }
      const arrived = goal && distance(s.me.pos, goal) < 2;
      if (arrived && high) watchUntil = s.now + 4 + s.random() * 5;
      if (!goal || arrived || s.now - pickedAt > GOAL_SEC || (s.idle && s.now - pickedAt > 1)) pick(s);
      // the gun for a fight at this range, never the scoped one just because the close radius is small
      return { goTo: goal!, slot: gunFor(s, Math.min(30, s.skill.fireRange)), reload: halfEmpty(s) };
    },
  };
}
