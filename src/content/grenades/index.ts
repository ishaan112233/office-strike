import { createRegistry } from '../../core/registry';
import type { GrenadeDef } from '../../core/grenades';
import { bazooka } from './bazooka';
import { flash } from './flash';
import { frag } from './frag';

/** Add a grenade by registering it here and in GRENADE_IDS; give it a default key in `client/controls/actions.ts`. */
export const grenades = createRegistry<GrenadeDef>();
[frag, flash].forEach((g) => grenades.register(g));

export const GRENADE_IDS = [frag.id, flash.id];

/** Picked up from the map, then held and fired like a gun. It is not one of the grenades: it is never in a bag, and no spawn brings one. */
export { bazooka };
