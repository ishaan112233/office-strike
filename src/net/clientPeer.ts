import type { ClientMsg, HostMsg } from '../protocol/messages';
import { unpack } from './codec';
import { applySignal, createQueue, FAST, PEER_CONFIG, SAFE, sendCandidates } from './peer';
import type { ErrorReason, Signaling } from './signaling';

export type JoinCode = ErrorReason | 'other_network';
const TEXT: Record<JoinCode, string> = {
  not_found: 'No room with that code.',
  full: 'This room is full.',
  closed: 'The host closed this room.',
  busy: 'Too many tries. Wait one minute.',
  unreachable: 'Could not reach the game service. Please try again.',
  other_network: 'Could not reach the host. Use the same Wi-Fi, and allow local network access if asked.',
};
export class JoinError extends Error {
  constructor(readonly code: JoinCode) {
    super(TEXT[code]);
  }
}

export interface Link {
  send(msg: ClientMsg): void;
  onMessage(fn: (msg: HostMsg) => void): void;
  onClose(fn: () => void): void;
  close(): void;
}

export interface ConnectOptions {
  timeoutMs: number;
  createPeer: (config: RTCConfiguration) => RTCPeerConnection;
  signaling: Signaling;
}

export function connectToHost({ timeoutMs, createPeer, signaling }: ConnectOptions): Promise<Link> {
  return new Promise((resolve, reject) => {
    const peer = createPeer(PEER_CONFIG);
    const enqueue = createQueue();
    const channels = new Map<string, RTCDataChannel>();
    let onMessage: (msg: HostMsg) => void = () => {};
    let onClose: () => void = () => {};
    let connected = false;

    const fail = (code: JoinCode) => {
      clearTimeout(timer);
      signaling.close();
      peer.close();
      reject(new JoinError(code));
    };
    const timer = setTimeout(() => fail('other_network'), timeoutMs);

    const link: Link = {
      send(msg) {
        const channel = channels.get(msg.t === 'input' ? FAST : SAFE);
        if (channel?.readyState === 'open') channel.send(JSON.stringify(msg));
      },
      onMessage: (fn) => { onMessage = fn; },
      onClose: (fn) => { onClose = fn; },
      close() {
        signaling.close();
        peer.close();
      },
    };

    peer.ondatachannel = ({ channel }) => {
      channels.set(channel.label, channel);
      channel.binaryType = 'arraybuffer';
      // text is read at once, so messages on the ordered channel stay in order
      channel.onmessage = ({ data }) => {
        if (typeof data === 'string') onMessage(JSON.parse(data) as HostMsg);
        else void unpack(data as ArrayBuffer).then((msg) => onMessage(msg), (error: unknown) => console.warn('unreadable snapshot', error));
      };
      channel.onclose = () => onClose();
      channel.onopen = () => {
        const open = [FAST, SAFE].every((label) => channels.get(label)?.readyState === 'open');
        if (!open || connected) return;
        connected = true;
        clearTimeout(timer);
        resolve(link);
      };
    };

    signaling.onMessage((msg) => {
      if (msg.t === 'error') {
        if (!connected) fail(msg.reason); // once connected, only the peer link matters
      } else if (msg.t === 'signal') {
        sendCandidates(peer, msg.from, signaling);
        enqueue(() => applySignal(peer, msg.from, msg.data, signaling));
      }
    });
  });
}
