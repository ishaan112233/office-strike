import { createCrew } from '../../src/bots/crew';
import { BOT_FILL } from '../../src/core/constants';
import { difficulties } from '../../src/content/difficulties';
import { grenades } from '../../src/content/grenades';
import { seeded } from '../../src/content/maps/builder';
import { throwables } from '../../src/content/throwables';
import { PRIMARY_IDS, weapons } from '../../src/content/weapons';
import { createMatch } from '../../src/core/match';
import type { Mover } from '../../src/core/movement';
import type { Box, MapDef, MatchEvent, Vec3 } from '../../src/core/types';

export const box = (x: number, bottom: number, z: number, w: number, h: number, d: number, kind = 'wall'): Box =>
  ({ kind, center: { x, y: bottom + h / 2, z }, size: { x: w, y: h, z: d } });

/** a square of open ground, with whatever else a test puts on it */
export const yard = (boxes: Box[] = [], spawns: Vec3[] = [{ x: 0, y: 0, z: 0 }], side = 60): MapDef =>
  ({ id: 'yard', boxes: [box(0, -1, 0, side, 1, side, 'deck'), ...boxes], spawns });

export function botMatch(map: MapDef, mover: Mover, { level = 'high', size = BOT_FILL, seed = 1 } = {}) {
  const random = seeded(seed);
  const match = createMatch({ map, mover, weapons, grenades, throwables, random });
  const crew = createCrew({ match, map, skill: difficulties.get(level), weapons, primaries: PRIMARY_IDS, grenades, throwables, random, size });
  const tick = (): MatchEvent[] => {
    crew.tick(1 / 60);
    const events = match.tick(1 / 60);
    crew.hear(events);
    return events;
  };
  const run = (seconds: number): MatchEvent[] => Array.from({ length: Math.round(seconds * 60) }, tick).flat();
  return { match, crew, tick, run, players: () => match.snapshot().players };
}
