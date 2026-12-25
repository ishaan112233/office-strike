import type { InputCmd, MatchEvent, PlayerId, Snapshot } from '../core/types';

/** Inputs repeat the last few commands, because the fast channel may lose packets. */
export type ClientMsg = { t: 'input'; cmds: InputCmd[] } | { t: 'hello'; name: string; primary: string };

export type HostMsg =
  | { t: 'welcome'; id: PlayerId; mapId: string }
  | { t: 'snap'; snap: Snapshot }
  | { t: 'events'; events: MatchEvent[] }
  | { t: 'full' };

export const MAX_CMDS_PER_MSG = 4;
export const MAX_MSG_BYTES = 2048;
export const NAME_MAX = 16;
