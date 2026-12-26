import { createRegistry } from '../../core/registry';
import type { ThrowableDef } from '../../core/throwables';
import { banana } from './banana';
import { brick } from './brick';
import { duck } from './duck';
import { stapler } from './stapler';

/** Add an item with a file like the others here, and one entry in this list. */
export const throwables = createRegistry<ThrowableDef>();
[banana, brick, duck, stapler].forEach((t) => throwables.register(t));

export const THROWABLE_IDS = throwables.all().map((t) => t.id);
