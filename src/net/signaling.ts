export type ErrorReason = 'not_found' | 'full' | 'closed' | 'busy' | 'unreachable';

export type ServerSignal =
  | { t: 'joined'; peerId: string }
  | { t: 'peer'; peerId: string }
  | { t: 'left'; peerId: string }
  | { t: 'signal'; from: string; data: SignalData }
  | { t: 'error'; reason: ErrorReason };

export type SignalData = { sdp: RTCSessionDescriptionInit } | { candidate: RTCIceCandidateInit };
export type ClientSignal = { t: 'ping' } | { t: 'signal'; to: string; data: SignalData } | { t: 'kick'; peerId: string };

export interface Signaling {
  send(msg: ClientSignal): void;
  onMessage(fn: (msg: ServerSignal) => void): void;
  close(): void;
}

const PING_MS = 30_000;
const RETRY_MS = 2_000;

/** The host keeps its socket alive and reconnects, because the room lives only as long as it does. */
export function wsSignaling(code: string, hostToken?: string): Signaling {
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
  const query = hostToken ? `?token=${encodeURIComponent(hostToken)}` : '';
  const url = `${scheme}://${location.host}/api/rooms/${encodeURIComponent(code)}/ws${query}`;
  const outbox: string[] = [];
  let listener: (msg: ServerSignal) => void = () => {};
  let done = false;
  let socket: WebSocket;

  const send = (msg: ClientSignal) => {
    const text = JSON.stringify(msg);
    if (socket.readyState === WebSocket.OPEN) socket.send(text);
    else outbox.push(text);
  };
  const ping = hostToken ? setInterval(() => send({ t: 'ping' }), PING_MS) : undefined;
  const stop = () => {
    done = true;
    clearInterval(ping);
  };

  function open(): void {
    socket = new WebSocket(url);
    socket.addEventListener('open', () => outbox.splice(0).forEach((m) => socket.send(m)));
    socket.addEventListener('message', (e) => {
      const msg = JSON.parse(String((e as MessageEvent).data)) as ServerSignal;
      if (msg.t === 'error' && msg.reason === 'not_found') stop(); // the room is gone
      listener(msg);
    });
    socket.addEventListener('close', () => {
      if (done) return;
      if (hostToken) setTimeout(() => !done && open(), RETRY_MS);
      else listener({ t: 'error', reason: 'unreachable' });
    });
  }
  open();

  return {
    send,
    onMessage: (fn) => { listener = fn; },
    close() {
      stop();
      socket.close();
    },
  };
}
