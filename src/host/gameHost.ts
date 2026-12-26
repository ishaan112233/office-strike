import { MAX_PLAYERS, SNAPSHOT_EVERY_TICKS, TICK_HZ } from '../core/constants';
import { createLoop } from '../core/loop';
import { createMatch, type Match, type MatchOptions } from '../core/match';
import type { MatchEvent, PlayerId } from '../core/types';
import type { HostMsg } from '../protocol/messages';
import { parseClientMsg } from '../protocol/validate';

export type Send = (to: PlayerId | 'all', msg: HostMsg) => void;

/** Players the host runs itself. `fill` is told how many people are in the match. */
export interface Fillers {
  fill(people: number): void;
  tick(dt: number): void;
  hear(events: MatchEvent[]): void;
}
export type HostOptions = MatchOptions & { send: Send; bots?: (match: Match) => Fillers };

export function createGameHost({ send, bots, ...options }: HostOptions) {
  const match = createMatch(options);
  const joined = new Set<PlayerId>();
  const fillers = bots?.(match);
  fillers?.fill(0);
  let ticks = 0;
  const loop = createLoop(TICK_HZ, (dt) => {
    fillers?.tick(dt);
    const events = match.tick(dt);
    fillers?.hear(events);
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
      fillers?.fill(joined.size);
      match.addPlayer(id, msg.name, msg.primary);
      send(id, { t: 'welcome', id, mapId: options.map.id });
    },
    leave(id: PlayerId): void {
      if (!joined.delete(id)) return;
      match.removePlayer(id);
      fillers?.fill(joined.size);
    },
    advance: (elapsedSec: number) => loop.advance(elapsedSec),
  };
}
