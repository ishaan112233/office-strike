import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { connectToHost, JoinError } from '../../src/net/clientPeer';
import type { ServerSignal, Signaling } from '../../src/net/signaling';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function setup() {
  let deliver: (m: ServerSignal) => void = () => {};
  const signaling: Signaling = { send: vi.fn(), onMessage: (fn) => { deliver = fn; }, close: vi.fn() };
  const configs: RTCConfiguration[] = [];
  const createPeer = (config: RTCConfiguration) => {
    configs.push(config);
    return { close: vi.fn() } as unknown as RTCPeerConnection;
  };
  const result = connectToHost({ timeoutMs: 10_000, createPeer, signaling }).catch((e: JoinError) => e);
  return { deliver: (m: ServerSignal) => deliver(m), configs, result, signaling };
}

it('reports another network after 10 s, using no relay servers', async () => {
  const s = setup();
  await vi.advanceTimersByTimeAsync(10_000);
  expect(await s.result).toMatchObject({ code: 'other_network', message: 'Could not reach the host. Use the same Wi-Fi, and allow local network access if asked.' });
  expect(s.configs[0]).toEqual({ iceServers: [] });
  expect(s.signaling.close).toHaveBeenCalled();
});
it.each([
  ['not_found', 'No room with that code.'],
  ['full', 'This room is full.'],
  ['closed', 'The host closed this room.'],
  ['busy', 'Too many tries. Wait one minute.'],
  ['unreachable', 'Could not reach the game service. Please try again.'],
] as const)('maps %s to its message', async (reason, message) => {
  const s = setup();
  s.deliver({ t: 'error', reason });
  expect(await s.result).toMatchObject({ code: reason, message });
});
