import { createRegistry } from '../../core/registry';
import type { Throwables, ThrowableDef } from '../../core/throwables';
import { banana } from './banana';
import { brick } from './brick';
import { duck } from './duck';
import { stapler } from './stapler';

/** Add an item with a file like the others here, and one entry in this list. */
export const throwables = createRegistry<ThrowableDef>();
[banana, brick, duck, stapler].forEach((t) => throwables.register(t));

export const THROWABLE_IDS = throwables.all().map((t) => t.id);

/**
 * The one switch for the funny items. Off: nobody spawns with them, so there are none to loot or pick up,
 * bots have none, and their models are not downloaded. Set to true to bring them back.
 */
const FUNNY_ITEMS = false;
/** what a match is played with */
export const inPlay: Throwables = FUNNY_ITEMS ? throwables : { all: () => [], get: throwables.get };
