import type { GrenadeDef } from '../../core/grenades';

const RANGE = 37.5;
const MAX_SECONDS = 3.5;

export const flash: GrenadeDef = {
  id: 'flash', name: 'Flash grenade', perLife: 3, fuseSec: 1.8, throwSpeed: 17,
  burst({ pos, players, clear, flash: blind }) {
    for (const p of players) {
      const to = { x: pos.x - p.eye.x, y: pos.y - p.eye.y, z: pos.z - p.eye.z };
      const distance = Math.hypot(to.x, to.y, to.z);
      if (distance >= RANGE || !clear(pos, p.eye)) continue;
      const cos = Math.cos(p.pitch);
      const look = { x: -Math.sin(p.yaw) * cos, y: Math.sin(p.pitch), z: -Math.cos(p.yaw) * cos };
      const facing = (look.x * to.x + look.y * to.y + look.z * to.z) / Math.max(distance, 1e-6);
      // looking away still dazzles a little when close
      const strength = (facing > 0.2 ? 1 : 0.25) * (1 - (distance / RANGE) * 0.6);
      if (strength > 0.2) blind(p.id, MAX_SECONDS * strength);
    }
  },
};
