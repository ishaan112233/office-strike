import { blinded } from './blinded';
import { dodge } from './dodge';
import { engage } from './engage';
import { hunt } from './hunt';
import { restock } from './restock';
import { roam } from './roam';
import type { Behaviour } from './types';

/** Add a behaviour here. Each bot gets its own copy of every one, and they keep their own notes. */
export const BEHAVIOURS: (() => Behaviour)[] = [blinded, dodge, engage, restock, hunt, roam];
