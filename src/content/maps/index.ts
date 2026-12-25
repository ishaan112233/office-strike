import { createRegistry } from '../../core/registry';
import type { MapDef } from '../../core/types';
import { cargoDeck } from './cargoDeck';
import { testRange } from './testRange';

/** Add a map by registering it here. */
export const maps = createRegistry<MapDef>();
[cargoDeck, testRange].forEach((m) => maps.register(m));

export const DEFAULT_MAP = cargoDeck.id;
