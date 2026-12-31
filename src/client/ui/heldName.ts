/** The name to show for whatever is in hand: a gun, a grenade, a throwable, or nothing. */
import { bazooka, GRENADE_IDS, grenades } from '../../content/grenades';
import { THROWABLE_IDS, throwables } from '../../content/throwables';
import { weapons } from '../../content/weapons';

export function heldName(id: string): string {
  if (id === '') return 'Empty hand';
  if (id === bazooka.id) return bazooka.name;
  if (GRENADE_IDS.includes(id)) return grenades.get(id).name;
  return THROWABLE_IDS.includes(id) ? throwables.get(id).name : weapons.get(id).name;
}
