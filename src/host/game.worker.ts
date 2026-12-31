/** The host's match runs here, so a hidden tab does not slow it down. */
import { createCrew } from '../bots/crew';
import { difficulties } from '../content/difficulties';
import { bazooka, grenades } from '../content/grenades';
import { DEFAULT_MAP, maps } from '../content/maps';
import { inPlay } from '../content/throwables';
import { PRIMARY_IDS, weapons } from '../content/weapons';
import type { Match } from '../core/match';
import { createMover } from '../core/movement';
import { createGameHost, type Send } from './gameHost';
import type { HostMsg } from '../protocol/messages';

export type ToWorker = { k: 'msg'; id: string; raw: string } | { k: 'leave'; id: string };
export type FromWorker = { k: 'ready' } | { k: 'out'; to: string; msg: HostMsg };

const post = (msg: FromWorker) => self.postMessage(msg);
const send: Send = (to, msg) => post({ k: 'out', to, msg });

// the host puts the room's settings in the worker's name
const settings = JSON.parse(self.name || '{}') as { mapId?: string; minutes?: number; bots?: string };
const map = maps.get(settings.mapId ?? DEFAULT_MAP);
const durationSec = settings.minutes ? settings.minutes * 60 : undefined;
/** the difficulty chosen for the room; none means people only */
const skill = settings.bots ? difficulties.get(settings.bots) : undefined;
createMover(map).then((mover) => {
  const bots = skill && ((match: Match) => createCrew({ match, map, skill, weapons, primaries: PRIMARY_IDS, grenades, throwables: inPlay }));
  const host = createGameHost({ map, mover, weapons, grenades, throwables: inPlay, rocket: bazooka, durationSec, send, bots });
  self.onmessage = ({ data }: MessageEvent<ToWorker>) => {
    if (data.k === 'msg') host.receive(data.id, data.raw);
    else host.leave(data.id);
  };
  let last = performance.now();
  setInterval(() => {
    const now = performance.now();
    host.advance((now - last) / 1000);
    last = now;
  }, 1000 / 120);
  post({ k: 'ready' });
});
