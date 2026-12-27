/** Where room state lives. Functions share nothing, so every rule that spans players goes through here. */
export interface RoomStore {
  /** Reserves a code. False if the code is in use. */
  claim(code: string, token: string): Promise<boolean>;
  token(code: string): Promise<string | null>;
  /** Marks the host online. The newest host socket wins: a dead one must not lock the host out. */
  takeHost(code: string, owner: string): Promise<void>;
  hasHost(code: string): Promise<boolean>;
  /** The host is alive: push the expiry of the room forward. */
  keepAlive(code: string): Promise<void>;
  /** The host is gone: the room ends unless it returns within the grace time. */
  releaseHost(code: string, owner: string): Promise<void>;
  addPeer(code: string, id: string): Promise<'ok' | 'full'>;
  removePeer(code: string, id: string): Promise<void>;
  publish(channel: string, text: string): Promise<void>;
  subscribe(channel: string, listener: (text: string) => void): Promise<() => Promise<void>>;
  /** Takes one slot in a one minute window. False when the window is full. */
  take(key: string, limit: number): Promise<boolean>;
  giveBack(key: string): Promise<void>;
}

export const MAX_PEERS = 16;
export const UNUSED_ROOM_S = 60;
// a guest socket cannot outlive the function (300 s), so an older entry missed its cleanup
export const PEER_TTL_S = 330;
// long enough for a phone host to go to another app, send the room code and come back
export const HOST_GRACE_S = 180;
/** Six missed pings. */
export const HOST_TTL_S = 180;
export const LIMIT_WINDOW_S = 60;
