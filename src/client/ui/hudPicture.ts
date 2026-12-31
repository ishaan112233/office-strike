/** The pictures on the HUD, drawn from the models. */
import type { Assets, GunId } from '../scene/assets';
import { silhouette } from './silhouette';

/** the most room a picture takes in the inventory, in screen pixels */
const ROOM = { slot: [200, 56], badge: [24, 30], feed: [35, 15] } as const;

export const hudPicture = (assets: Assets) => (id: string, place: keyof typeof ROOM): HTMLCanvasElement | null => {
  const model = assets.guns[id as GunId]?.model ?? assets.launchers[id] ?? assets.grenades[id] ?? assets.items[id];
  const [width, height] = ROOM[place];
  return model ? silhouette(model, width, height) : null;
};

export const inventoryParts = (byId: (id: string) => HTMLElement) => ({
  root: byId('loadout'), slots: byId('slots'), rounds: byId('rounds'), ammo: byId('ammoValue'), reserve: byId('ammoMax'),
  name: byId('weapon'), badge: byId('handBadge'), icon: byId('handIcon'), count: byId('handCount'),
});
