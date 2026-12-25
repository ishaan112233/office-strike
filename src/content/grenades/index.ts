import { createRegistry } from '../../core/registry';
import type { GrenadeDef } from '../../core/grenades';
import { flash } from './flash';
import { frag } from './frag';

/** Add a grenade by registering it here, and give it a key in the client input. */
export const grenades = createRegistry<GrenadeDef>();
[frag, flash].forEach((g) => grenades.register(g));

export const GRENADE_IDS = [frag.id, flash.id];
