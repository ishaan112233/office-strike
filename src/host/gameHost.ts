import { MAX_PLAYERS, SNAPSHOT_EVERY_TICKS, TICK_HZ } from '../core/constants';
import { createLoop } from '../core/loop';
import { createMatch, type MatchOptions } from '../core/match';
import type { PlayerId } from '../core/types';
import type { HostMsg } from '../protocol/messages';
import { parseClientMsg } from '../protocol/validate';

export type Send = (to: PlayerId | 'all', msg: HostMsg) => void;

export function createGameHost({ send, ...options }: MatchOptions & { send: Send }) {
  const match = createMatch(options);
  const joined = new Set<PlayerId>();
  let ticks = 0;
  const loop = createLoop(TICK_HZ, (dt) => {
    const events = match.tick(dt);
    if (events.length) send('all', { t: 'events', events });
    if (++ticks % SNAPSHOT_EVERY_TICKS === 0) send('all', { t: 'snap', snap: match.snapshot() });
  });

  return {
    receive(id: PlayerId, raw: string): void {
      const msg = parseClientMsg(raw);
      if (!msg) return;
      if (msg.t === 'input') {
        for (const cmd of msg.cmds) match.applyInput(id, cmd);
        return;
      }
      if (!joined.has(id) && joined.size >= MAX_PLAYERS) return send(id, { t: 'full' });
      joined.add(id);
      match.addPlayer(id, msg.name, msg.primary);
      send(id, { t: 'welcome', id, mapId: options.map.id });
    },
    leave(id: PlayerId): void {
      joined.delete(id);
      match.removePlayer(id);
    },
    advance: (elapsedSec: number) => loop.advance(elapsedSec),
  };
}
