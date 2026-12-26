/**
 * What the hand after the last gun can hold: the throwables carried, then each grenade kind still left.
 * The host and the screen share this, so both agree on what is in the hand.
 */
export function handKinds(grenadeIds: string[], grenades: Record<string, number>, items: string[]): string[] {
  return [...new Set(items), ...grenadeIds.filter((id) => (grenades[id] ?? 0) > 0)];
}
