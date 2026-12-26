import { createRegistry } from '../../core/registry';
import type { Skill } from '../../bots/skill';
import { high } from './high';
import { medium } from './medium';

/** Add a difficulty by registering it here. Each one appears on the Create room form. */
export const difficulties = createRegistry<Skill>();
[medium, high].forEach((d) => difficulties.register(d));

export const DEFAULT_DIFFICULTY = medium.id;
