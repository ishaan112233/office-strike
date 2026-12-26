/** Flashed: it can see nothing, so it backs off until its eyes clear. */
import type { Behaviour } from './types';

export function blinded(): Behaviour {
  let side = 0;
  return {
    id: 'blinded',
    urge: (s) => (s.now < s.memory.blindUntil ? 100 : 0),
    act({ me, random, straight }) {
      side ||= random() < 0.5 ? -1 : 1;
      // backwards and a little to one side
      const x = Math.sin(me.yaw) + Math.cos(me.yaw) * side * 0.6;
      const z = Math.cos(me.yaw) - Math.sin(me.yaw) * side * 0.6;
      const length = Math.hypot(x, z);
      const step = { x: x / length, z: z / length };
      return straight({ x: me.pos.x + step.x, y: me.pos.y, z: me.pos.z + step.z }) ? { step } : {};
    },
  };
}
