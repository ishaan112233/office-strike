/** Node adapter: HTTP and WebSocket requests in, service calls out. */
import { createServer, type IncomingMessage } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import type { createService, Socket } from './service.js';

type Service = ReturnType<typeof createService>;

/** Reads the code from the public path, or from the query that a hosting rewrite adds. */
export function parseTarget(url: string): { create: boolean; code: string | null; token: string | null } {
  const { pathname, searchParams } = new URL(url, 'http://local');
  const fromPath = pathname.match(/^\/api\/rooms\/([^/]+)(\/ws)?$/)?.[1];
  const code = fromPath ?? searchParams.get('room');
  const valid = code !== null && /^[A-Z2-9]{6}$/.test(code);
  return { create: code === null, code: valid ? code : null, token: searchParams.get('token') };
}

// set by the hosting edge, which overwrites what a client sends
const ipOf = (request: IncomingMessage) => String(request.headers['x-real-ip'] ?? request.socket.remoteAddress ?? 'local');

const asSocket = (ws: WebSocket): Socket => ({
  send: (text) => ws.readyState === ws.OPEN && ws.send(text),
  close: (code) => ws.close(code),
  onMessage: (fn) => void ws.on('message', (data) => fn(String(data))),
  onClose: (fn) => void ws.on('close', fn).on('error', fn),
});

export function createSignalServer(service: () => Promise<Service>) {
  const server = createServer((request, response) => {
    const reply = (status: number, body: unknown) => {
      const json = typeof body !== 'string';
      response.writeHead(status, { 'content-type': json ? 'application/json' : 'text/plain', 'cache-control': 'no-store' });
      response.end(json ? JSON.stringify(body) : body);
    };
    void (async () => {
      const { create, code } = parseTarget(request.url ?? '/');
      const { createRoom, findRoom } = await service();
      const result = create && request.method === 'POST' ? await createRoom(ipOf(request))
        : code !== null ? await findRoom(ipOf(request), code)
        : { status: 404, body: 'Not found' };
      reply(result.status, result.body);
    })().catch((e: Error) => {
      process.stderr.write(`signal: ${e.message}\n`);
      reply(503, 'Please try again');
    });
  });

  const sockets = new WebSocketServer({ server, maxPayload: 32_768 });
  sockets.on('connection', (ws, request) => {
    const { code, token } = parseTarget(request.url ?? '/');
    if (code === null) return ws.close(1008);
    const socket = asSocket(ws);
    // messages that arrive while the store connects must not be lost
    const early: string[] = [];
    let listener: (text: string) => void = (text) => early.push(text);
    let gone = false;
    let closed: () => void = () => {
      gone = true;
    };
    socket.onMessage((text) => listener(text));
    socket.onClose(() => closed());
    void service()
      .then(({ connect }) =>
        connect(
          {
            ...socket,
            onMessage: (fn) => {
              listener = fn;
              early.splice(0).forEach(fn);
            },
            onClose: (fn) => {
              closed = fn;
              if (gone) fn();
            },
          },
          ipOf(request),
          code,
          token,
        ),
      )
      .catch((e: Error) => {
        process.stderr.write(`signal: ${e.message}\n`);
        ws.close(1011);
      });
  });
  return server;
}
