import { cargoTheme } from './cargo';
import { cityTheme } from './city';
import { constructionTheme } from './construction';
import type { Theme } from './types';

/** A map names its theme. Add a look by adding it here. */
export const themes: Record<string, Theme> = { cargo: cargoTheme, construction: constructionTheme, city: cityTheme };
