/** Bags left by dead players. */
import type { Vec3 } from './types';

export interface Bag {
  id: number;
  pos: Vec3;
  /** magazines per weapon slot, so they fit whatever the looter carries */
  mags: number[];
  grenades: Record<string, number>;
  /** throwables the player was carrying */
  items: string[];
  health: number;
  expiresAtMs: number;
}
const LIFE_MS = 60_000;
export const LOOT_REACH_M = 2;

export const inReach = (player: Vec3, bag: Vec3): boolean =>
  Math.hypot(player.x - bag.x, player.z - bag.z) <= LOOT_REACH_M && Math.abs(player.y - bag.y) < 1.5;

export function createLoot() {
  let bags: Bag[] = [];
  let nextId = 1;
  return {
    drop(contents: Omit<Bag, 'id' | 'expiresAtMs'>, timeMs: number): void {
      bags.push({ ...contents, id: nextId++, expiresAtMs: timeMs + LIFE_MS });
    },
    /** removes and returns a bag the player can reach */
    take(player: Vec3): Bag | undefined {
      const bag = bags.find((b) => inReach(player, b.pos));
      if (bag) bags = bags.filter((b) => b !== bag);
      return bag;
    },
    expire(timeMs: number): void {
      bags = bags.filter((b) => b.expiresAtMs > timeMs);
    },
    list: () => bags.map(({ id, pos }) => ({ id, pos })),
  };
}
