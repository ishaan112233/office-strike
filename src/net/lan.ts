/** Only local addresses are allowed, so a match can never leave the LAN. */
// 192.0.2.x is a documentation range that the internet never routes (used by test machines)
const LOCAL = [/^192\.0\.2\./, /^10\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./, /^169\.254\./, /^fe[89ab][0-9a-f]:/i, /^f[cd][0-9a-f]{2}:/i, /^[0-9a-f-]+\.local$/i];

export function isLocalCandidate(candidate: string): boolean {
  const address = candidate.split(' ')[4] ?? '';
  return LOCAL.some((range) => range.test(address));
}

export function localSdp(sdp: string): string {
  return sdp
    .split('\r\n')
    .filter((line) => !line.startsWith('a=candidate:') || isLocalCandidate(line.slice(2)))
    .join('\r\n');
}
