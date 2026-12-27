import { DurableObject } from 'cloudflare:workers';
import { makeCode, Room } from './room';

interface Env {
  ROOMS: DurableObjectNamespace<RoomObject>;
  LIMITS: DurableObjectNamespace<Limiter>;
  ASSETS: Fetcher;
}

const MAX_SIGNAL_BYTES = 16_384;
// a whole LAN shares one public address
const MAX_WRONG_CODES_PER_MIN = 30;
const HOST_GRACE_MS = 180_000;
const MAX_ROOMS_PER_MIN = 10;
const UNUSED_ROOM_MS = 60_000;

/** A socket is the only way to give a browser a reason it can read. */
function refuseSocket(reason: string): Response {
  const [client, server] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket];
  server.accept();
  server.send(JSON.stringify({ t: 'error', reason }));
  server.close(1000);
  return new Response(null, { status: 101, webSocket: client });
}

/** Counts events per key (one object per IP address) in a one minute window. */
export class Limiter extends DurableObject<Env> {
  private times: number[] = [];
  /** Takes a slot. Taking before checking the code means parallel requests cannot slip past. */
  take(limit: number): boolean {
    const now = Date.now();
    this.times = this.times.filter((t) => now - t < 60_000);
    if (this.times.length >= limit) return false;
    this.times.push(now);
    return true;
  }

  giveBack(): void {
    this.times.pop();
  }
}

export class RoomObject extends DurableObject<Env> {
  private room = new Room();
  private token: string | null = null;
  private createdAt = 0;
  private closing: ReturnType<typeof setTimeout> | undefined;
  private sockets = new Map<string, WebSocket>();

  claim(token: string): boolean {
    const stale = !this.sockets.has('host') && Date.now() - this.createdAt > UNUSED_ROOM_MS;
    if (this.token && !stale) return false;
    this.token = token;
    this.createdAt = Date.now();
    this.room = new Room();
    return true;
  }

  exists(): boolean {
    return this.token !== null;
  }

  override async fetch(request: Request): Promise<Response> {
    const [client, server] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket];
    server.accept();
    const given = new URL(request.url).searchParams.get('token');
    const isHost = given !== null && given === this.token;
    const id = isHost ? 'host' : crypto.randomUUID().slice(0, 8);
    const refuse = (reason: string) => {
      server.send(JSON.stringify({ t: 'error', reason }));
      server.close(1000);
    };

    if (!this.token) refuse('not_found');
    else if (!isHost && !this.sockets.has('host')) refuse('closed');
    else if (isHost && this.sockets.has('host')) refuse('closed');
    else {
      const result = this.room.join(id);
      if (!result.ok) refuse(result.reason);
      else this.attach(id, server);
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  private attach(id: string, socket: WebSocket): void {
    if (id === 'host') clearTimeout(this.closing ?? null);
    this.sockets.set(id, socket);
    socket.addEventListener('message', (e) => this.relay(id, e.data));
    socket.addEventListener('close', () => this.drop(id));
    socket.addEventListener('error', () => this.drop(id));
    if (id !== 'host') {
      this.tell(id, { t: 'joined', peerId: id });
      this.tell('host', { t: 'peer', peerId: id });
    }
  }

  /** Players may only talk to the host. */
  private relay(from: string, data: string | ArrayBuffer): void {
    if (typeof data !== 'string' || data.length > MAX_SIGNAL_BYTES) return;
    let msg: { t?: unknown; to?: unknown; data?: unknown; peerId?: unknown };
    try {
      msg = JSON.parse(data) ?? {};
    } catch {
      return;
    }
    if (msg.t === 'signal' && typeof msg.to === 'string') {
      if (from === 'host' || msg.to === 'host') this.tell(msg.to, { t: 'signal', from, data: msg.data });
    } else if (msg.t === 'kick' && from === 'host' && typeof msg.peerId === 'string') {
      this.room.kick(msg.peerId);
      this.sockets.get(msg.peerId)?.close(1000);
      this.sockets.delete(msg.peerId);
    }
  }

  private drop(id: string): void {
    if (!this.sockets.delete(id)) return;
    this.room.leave(id);
    if (id !== 'host') return this.tell('host', { t: 'left', peerId: id });
    // give the host time to reconnect before the room ends
    this.closing = setTimeout(() => this.end(), HOST_GRACE_MS);
  }

  private end(): void {
    for (const socket of this.sockets.values()) {
      socket.send(JSON.stringify({ t: 'error', reason: 'closed' }));
      socket.close(1000);
    }
    this.sockets.clear();
    this.room.close();
    this.token = null;
  }

  private tell(id: string, msg: object): void {
    this.sockets.get(id)?.send(JSON.stringify(msg));
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
    const limiter = (kind: string) => env.LIMITS.get(env.LIMITS.idFromName(`${kind}:${ip}`));
    const room = (code: string) => env.ROOMS.get(env.ROOMS.idFromName(code));

    if (request.method === 'POST' && pathname === '/api/rooms') {
      if (!(await limiter('create').take(MAX_ROOMS_PER_MIN))) return new Response('Too many requests', { status: 429 });
      const hostToken = crypto.randomUUID();
      const random = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = makeCode(random);
        if (await room(code).claim(hostToken)) return Response.json({ code, hostToken });
      }
      return new Response('Please try again', { status: 503 });
    }

    const match = pathname.match(/^\/api\/rooms\/([A-Z2-9]{6})(\/ws)?$/);
    if (match) {
      const code = match[1]!;
      const upgrade = match[2] !== undefined && request.headers.get('Upgrade') === 'websocket';
      const wrong = limiter('wrong');
      if (!(await wrong.take(MAX_WRONG_CODES_PER_MIN))) {
        return upgrade ? refuseSocket('busy') : new Response('Too many requests', { status: 429 });
      }
      const found = await room(code).exists();
      if (found) await wrong.giveBack();
      if (upgrade) return room(code).fetch(request);
      return found ? Response.json({ code }) : new Response('No room with that code.', { status: 404 });
    }
    return env.ASSETS.fetch(request);
  },
};
