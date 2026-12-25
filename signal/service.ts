/** The room-code service, free of any hosting platform. Same wire contract as worker.ts. */
import { makeCode } from './room.js';
import type { RoomStore } from './store.js';

const MAX_SIGNAL_BYTES = 16_384;
// a whole LAN shares one public address
const MAX_WRONG_CODES_PER_MIN = 30;
const MAX_ROOMS_PER_MIN = 10;

export interface Socket {
  send(text: string): void;
  close(code: number): void;
  onMessage(fn: (text: string) => void): void;
  onClose(fn: () => void): void;
}

export interface Reply { status: number; body: unknown }

export function createService(store: RoomStore, uuid: () => string, random: () => number) {
  const channel = (code: string, id: string) => `room:${code}:to:${id}`;

  async function createRoom(ip: string): Promise<Reply> {
    if (!(await store.take(`create:${ip}`, MAX_ROOMS_PER_MIN))) return { status: 429, body: 'Too many requests' };
    const hostToken = uuid();
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = makeCode(random);
      if (await store.claim(code, hostToken)) return { status: 200, body: { code, hostToken } };
    }
    return { status: 503, body: 'Please try again' };
  }

  /** Takes a slot before the check, so parallel requests cannot slip past the guess limit. */
  async function guess(ip: string, code: string): Promise<{ allowed: boolean; token: string | null }> {
    if (!(await store.take(`wrong:${ip}`, MAX_WRONG_CODES_PER_MIN))) return { allowed: false, token: null };
    const token = await store.token(code);
    if (token !== null) await store.giveBack(`wrong:${ip}`);
    return { allowed: true, token };
  }

  async function findRoom(ip: string, code: string): Promise<Reply> {
    const { allowed, token } = await guess(ip, code);
    if (!allowed) return { status: 429, body: 'Too many requests' };
    return token === null ? { status: 404, body: 'No room with that code.' } : { status: 200, body: { code } };
  }

  async function connect(socket: Socket, ip: string, code: string, given: string | null): Promise<void> {
    // listen before the first await, or an early message is lost
    const early: string[] = [];
    let handle = (text: string) => void early.push(text);
    let closed = false;
    let leave = async () => {};
    socket.onMessage((text) => handle(text));
    socket.onClose(() => {
      closed = true;
      void leave();
    });
    const refuse = (reason: string) => {
      socket.send(JSON.stringify({ t: 'error', reason }));
      socket.close(1000);
    };

    const { allowed, token } = await guess(ip, code);
    if (!allowed) return refuse('busy');
    if (token === null) return refuse('not_found');
    const isHost = given !== null && given === token;
    const id = isHost ? 'host' : uuid().slice(0, 8);
    const owner = uuid();
    if (isHost) {
      await store.publish(channel(code, id), 'kick'); // an older host socket, if one is still open
      await store.takeHost(code, owner);
    } else if (!(await store.hasHost(code))) return refuse('closed');
    if (!isHost && (await store.addPeer(code, id)) === 'full') return refuse('full');

    const tell = (to: string, msg: object) => store.publish(channel(code, to), JSON.stringify(msg));
    const unsubscribe = await store.subscribe(channel(code, id), (text) => {
      if (text === 'kick') socket.close(1000);
      else socket.send(text);
    });
    leave = async () => {
      await unsubscribe();
      if (isHost) return store.releaseHost(code, owner);
      await store.removePeer(code, id);
      await tell('host', { t: 'left', peerId: id });
    };
    if (closed) return leave();

    /** Players may only talk to the host. */
    handle = (text) => {
      if (text.length > MAX_SIGNAL_BYTES) return;
      let msg: { t?: unknown; to?: unknown; data?: unknown; peerId?: unknown };
      try {
        msg = JSON.parse(text) ?? {};
      } catch {
        return;
      }
      if (msg.t === 'ping' && isHost) void store.keepAlive(code);
      else if (msg.t === 'signal' && typeof msg.to === 'string') {
        if (isHost || msg.to === 'host') void tell(msg.to, { t: 'signal', from: id, data: msg.data });
      } else if (msg.t === 'kick' && isHost && typeof msg.peerId === 'string') {
        void store.publish(channel(code, msg.peerId), 'kick');
      }
    };
    early.splice(0).forEach(handle);

    if (isHost) return;
    socket.send(JSON.stringify({ t: 'joined', peerId: id }));
    await tell('host', { t: 'peer', peerId: id });
  }

  return { createRoom, findRoom, connect };
}
