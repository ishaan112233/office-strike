/** Firing gives a player away: everyone sees where they are for a while after their last shot. */
import type { MatchEvent, PlayerId, PlayerSnapshot } from '../core/types';

export const REVEAL_SEC = 5;

export function createReveals() {
  const until = new Map<PlayerId, number>();
  return {
    /** `nowMs` is any steady clock, the same one `shooters` is asked with */
    events(events: MatchEvent[], nowMs: number): void {
      for (const e of events) {
        if (e.type === 'shot') until.set(e.by, nowMs + REVEAL_SEC * 1000);
        else if (e.type === 'kill') until.delete(e.victim); // a new life starts hidden
      }
    },
    /** the players now given away, as they are in `players`. My own shots are not for me to see. */
    shooters: (players: PlayerSnapshot[], myId: PlayerId, nowMs: number): PlayerSnapshot[] =>
      players.filter((p) => p.id !== myId && p.alive && nowMs < (until.get(p.id) ?? 0)),
  };
}
