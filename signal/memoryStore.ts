import { HOST_GRACE_S, HOST_TTL_S, LIMIT_WINDOW_S, MAX_PEERS, PEER_TTL_S, type RoomStore, UNUSED_ROOM_S } from './store.js';

interface Entry { token: string; expires: number; host: string | null; peers: Map<string, number> }

/** For tests. One process only. */
export function memoryStore(now: () => number = Date.now): RoomStore {
  const rooms = new Map<string, Entry>();
  const listeners = new Map<string, Set<(text: string) => void>>();
  const windows = new Map<string, { count: number; expires: number }>();
  const live = (code: string) => {
    const room = rooms.get(code);
    return room && room.expires > now() ? room : undefined;
  };
  const expireIn = (code: string, seconds: number) => {
    const room = live(code);
    if (room) room.expires = now() + seconds * 1000;
  };

  return {
    async claim(code, token) {
      if (live(code)) return false;
      rooms.set(code, { token, expires: now() + UNUSED_ROOM_S * 1000, host: null, peers: new Map() });
      return true;
    },
    token: async (code) => live(code)?.token ?? null,
    async takeHost(code, owner) {
      const room = live(code);
      if (room) room.host = owner;
      expireIn(code, HOST_TTL_S);
    },
    hasHost: async (code) => Boolean(live(code)?.host),
    keepAlive: async (code) => expireIn(code, HOST_TTL_S),
    async releaseHost(code, owner) {
      const room = live(code);
      if (room?.host !== owner) return;
      room.host = null;
      expireIn(code, HOST_GRACE_S);
    },
    async addPeer(code, id) {
      const peers = live(code)?.peers;
      if (!peers) return 'full';
      for (const [peer, joined] of peers) if (joined <= now() - PEER_TTL_S * 1000) peers.delete(peer);
      if (peers.size >= MAX_PEERS) return 'full';
      peers.set(id, now());
      return 'ok';
    },
    removePeer: async (code, id) => void live(code)?.peers.delete(id),
    async publish(channel, text) {
      listeners.get(channel)?.forEach((fn) => fn(text));
    },
    async subscribe(channel, listener) {
      const set = listeners.get(channel) ?? new Set();
      listeners.set(channel, set.add(listener));
      return async () => void set.delete(listener);
    },
    async take(key, limit) {
      let window = windows.get(key);
      if (!window || window.expires <= now()) windows.set(key, (window = { count: 0, expires: now() + LIMIT_WINDOW_S * 1000 }));
      if (window.count >= limit) return false;
      window.count++;
      return true;
    },
    async giveBack(key) {
      const window = windows.get(key);
      if (window && window.count > 0) window.count--;
    },
  };
}
