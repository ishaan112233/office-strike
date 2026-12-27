import type { GrenadeDef } from '../../core/grenades';

const RADIUS = 10.5;
const DAMAGE = 110;

export const frag: GrenadeDef = {
  id: 'frag', name: 'Damage grenade', perLife: 3, fuseSec: 2.7, throwSpeed: 23.8,
  burst({ pos, players, clear, damage }) {
    for (const p of players) {
      const distance = Math.hypot(p.chest.x - pos.x, p.chest.y - pos.y, p.chest.z - pos.z);
      // cover works: a blast blocked from both chest and head does nothing
      if (distance >= RADIUS || !(clear(pos, p.chest) || clear(pos, p.eye))) continue;
      damage(p.id, Math.round(DAMAGE * (1 - distance / RADIUS)));
    }
  },
};
