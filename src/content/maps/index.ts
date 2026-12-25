import { createRegistry } from '../../core/registry';
import type { MapDef } from '../../core/types';
import { cargoDeck } from './cargoDeck';
import { constructionSite } from './constructionSite';
import { overgrownCity } from './overgrownCity';
import { testRange } from './testRange';

/** Add a map by registering it here. */
export const maps = createRegistry<MapDef>();
[cargoDeck, constructionSite, overgrownCity, testRange].forEach((m) => maps.register(m));

/** offered in the menu */
export const PLAY_MAPS = [cargoDeck, constructionSite, overgrownCity];

export const DEFAULT_MAP = cargoDeck.id;
