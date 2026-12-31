/**
 * The inventory at the bottom of the screen: one slot for each gun, the one in use larger with its rounds,
 * and at its corner the grenade (or item) for the other hand. Slots come from the list of guns it is given,
 * so a new weapon or grenade shows up without a change here.
 */
import { GRENADE_IDS } from '../../content/grenades';
import type { PlayerSnapshot } from '../../core/types';
import { countItems } from './countItems';
import { heldName } from './heldName';

export interface InventoryParts {
  /** holds everything; marked `away` while the gun is not the thing in hand */
  root: HTMLElement;
  slots: HTMLElement;
  rounds: HTMLElement;
  ammo: HTMLElement;
  reserve: HTMLElement;
  /** what is in hand, in words, for screen readers */
  name: HTMLElement;
  badge: HTMLElement;
  icon: HTMLElement;
  count: HTMLElement;
}
/** A picture of a gun, grenade or item, or null when there is none. */
export type Picture = (id: string, place: 'slot' | 'badge') => HTMLElement | null;

export function createInventory(parts: InventoryParts, guns: string[], picture: Picture) {
  const slots = new Map(guns.map((id) => {
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.dataset.gun = id;
    slot.title = heldName(id);
    slot.append(picture(id, 'slot') ?? heldName(id));
    return [id, slot];
  }));
  parts.slots.replaceChildren(...slots.values());
  let active = guns[0]!; // the gun in hand, or the one that will come back
  let badged = '';

  return {
    /** `chosen` is the grenade or item the other hand would take */
    update(me: PlayerSnapshot, chosen: string): void {
      const gunOut = slots.has(me.weapon);
      if (gunOut) {
        // the host sends rounds only for what is in hand, so these stay while a grenade is out
        active = me.weapon;
        parts.ammo.textContent = me.reloading ? '--' : String(me.ammo);
        parts.reserve.textContent = `/${me.reserve}`;
      }
      for (const [id, slot] of slots) {
        slot.classList.toggle('active', id === active);
        slot.classList.toggle('spent', me.grenades[id] === 0); // a gun is not counted there, so only what is used up for good
      }
      const slot = slots.get(active)!;
      if (parts.rounds.parentElement !== slot) slot.append(parts.rounds);
      parts.root.classList.toggle('away', !gunOut);
      parts.name.textContent = heldName(me.weapon);

      const kind = chosen || GRENADE_IDS[0]!;
      const grenades = me.grenades[kind];
      const count = grenades ?? new Map(countItems(me.items)).get(kind) ?? 0;
      if (kind !== badged) {
        parts.icon.replaceChildren(picture(kind, 'badge') ?? '');
        parts.badge.title = heldName(kind);
        badged = kind;
      }
      parts.count.textContent = String(count);
      parts.badge.classList.toggle('waiting', (grenades === undefined ? me.itemWait : me.throwWait) > 0);
      parts.badge.classList.toggle('out', count === 0);
    },
  };
}
