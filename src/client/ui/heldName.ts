/** The name to show for whatever is in hand: a gun, a throwable, or nothing. */
import { THROWABLE_IDS, throwables } from '../../content/throwables';
import { weapons } from '../../content/weapons';

export function heldName(id: string): string {
  if (id === '') return 'No throwables';
  return THROWABLE_IDS.includes(id) ? throwables.get(id).name : weapons.get(id).name;
}
