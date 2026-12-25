import { expect, it } from 'vitest';
import { isLocalCandidate, localSdp } from '../../src/net/lan';

const c = (address: string) => `candidate:1 1 udp 2113937151 ${address} 50000 typ host`;

it.each(['10.0.0.4', '172.20.1.1', '192.168.1.9', '169.254.3.3', 'fe80::1', 'fd12:3456::1', 'a1b2-c3.local'])(
  'keeps %s', (a) => expect(isLocalCandidate(c(a))).toBe(true),
);
it.each(['8.8.8.8', '172.32.0.1', '2001:db8::1', '2401:4900::5', 'evil.example.com'])(
  'drops %s', (a) => expect(isLocalCandidate(c(a))).toBe(false),
);
it('strips public candidates from SDP', () => {
  const sdp = `v=0\r\na=${c('192.168.1.2')}\r\na=${c('8.8.8.8')}\r\na=end\r\n`;
  expect(localSdp(sdp)).toBe(`v=0\r\na=${c('192.168.1.2')}\r\na=end\r\n`);
});
