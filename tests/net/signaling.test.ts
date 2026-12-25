import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { wsSignaling, type ServerSignal } from '../../src/net/signaling';

class FakeSocket extends EventTarget {
  static OPEN = 1;
  static all: FakeSocket[] = [];
  readyState = 1;
  sent: string[] = [];
  constructor() { super(); FakeSocket.all.push(this); }
  send(m: string) { this.sent.push(m); }
  close() { this.dispatchEvent(new Event('close')); }
}

beforeEach(() => {
  FakeSocket.all = [];
  vi.useFakeTimers();
  vi.stubGlobal('WebSocket', FakeSocket);
  vi.stubGlobal('location', { protocol: 'https:', host: 'x' });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it('keeps the host connected: pings, then reconnects after a drop', () => {
  const signaling = wsSignaling('ABC234', 'token');
  vi.advanceTimersByTime(30_000);
  expect(FakeSocket.all[0]!.sent).toContain('{"t":"ping"}');
  FakeSocket.all[0]!.close();
  vi.advanceTimersByTime(2_000);
  expect(FakeSocket.all).toHaveLength(2);
  signaling.close();
  vi.advanceTimersByTime(60_000);
  expect(FakeSocket.all).toHaveLength(2);
});
it('tells a guest when the service cannot be reached', () => {
  const seen: ServerSignal[] = [];
  wsSignaling('ABC234').onMessage((m) => seen.push(m));
  FakeSocket.all[0]!.close();
  expect(seen).toEqual([{ t: 'error', reason: 'unreachable' }]);
});
