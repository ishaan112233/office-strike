/** A live grenade in sight: get away from it. Only skills that dodge do this. */
import type { Behaviour } from './types';

const AWAY_M = 12;

export function dodge(): Behaviour {
  return {
    id: 'dodge',
    urge: (s) => (s.skill.dodges && s.memory.danger ? 90 : 0),
    act({ me, memory }) {
      const from = memory.danger!;
      const length = Math.hypot(me.pos.x - from.x, me.pos.z - from.z) || 1;
      return { goTo: { x: me.pos.x + ((me.pos.x - from.x) / length) * AWAY_M, y: me.pos.y, z: me.pos.z + ((me.pos.z - from.z) / length) * AWAY_M } };
    },
  };
}
