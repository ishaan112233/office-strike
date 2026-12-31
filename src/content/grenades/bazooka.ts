import type { GrenadeDef } from '../../core/grenades';

/** hurts out to here; it kills inside half of it */
const RADIUS = 8;
const DAMAGE = 200;

/**
 * Picked up from the map (the match is given it as its `rocket`): for the bazooka `perLife` is the most a
 * player holds. Its rocket flies straight for `fuseSec` at most, and goes off at the first thing it touches.
 */
export const bazooka: GrenadeDef = {
  id: 'bazooka', name: 'Bazooka', perLife: 1, rocket: true, fuseSec: 3, throwSpeed: 60,
  burst({ pos, players, clear, damage }) {
    for (const p of players) {
      const distance = Math.hypot(p.chest.x - pos.x, p.chest.y - pos.y, p.chest.z - pos.z);
      // cover works, as with the damage grenade
      if (distance >= RADIUS || !(clear(pos, p.chest) || clear(pos, p.eye))) continue;
      damage(p.id, Math.round(DAMAGE * (1 - distance / RADIUS)));
    }
  },
};
