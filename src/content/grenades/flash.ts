import type { GrenadeDef } from '../../core/grenades';

/** Full white inside `full` metres, then fainter and shorter, and nothing at `range`. */
const ENEMY = { full: 15, range: 37.5 };
/** your own flash: throw it well away and it leaves you alone */
const SELF = { full: 8, range: 20 };
const MAX_SECONDS = 3.5;
const LOOKING_AWAY = 0.25;
const FAINTEST = 0.15; // anything weaker is not worth showing

export const flash: GrenadeDef = {
  id: 'flash', name: 'Flash grenade', perLife: 3, fuseSec: 1.95, throwSpeed: 23.8,
  burst({ pos, owner, players, clear, flash: blind }) {
    for (const p of players) {
      const to = { x: pos.x - p.eye.x, y: pos.y - p.eye.y, z: pos.z - p.eye.z };
      const distance = Math.hypot(to.x, to.y, to.z);
      const reach = p.id === owner ? SELF : ENEMY;
      if (distance >= reach.range || !clear(pos, p.eye)) continue;
      const cos = Math.cos(p.pitch);
      const look = { x: -Math.sin(p.yaw) * cos, y: Math.sin(p.pitch), z: -Math.cos(p.yaw) * cos };
      const facing = (look.x * to.x + look.y * to.y + look.z * to.z) / Math.max(distance, 1e-6);
      const near = Math.min(1, (reach.range - distance) / (reach.range - reach.full));
      const strength = near * (facing > 0.2 ? 1 : LOOKING_AWAY);
      if (strength >= FAINTEST) blind(p.id, MAX_SECONDS * strength, strength);
    }
  },
};
