/** Which of the carried weapons is in hand, by slot. */
const SWIPE_GAP_MS = 200;

export function createWeaponSelect(count: number, start: number) {
  let slot = start;
  let scrolledAt = -Infinity;
  return {
    slot: (): number => slot,
    pick(next: number): void {
      if (next >= 0 && next < count) slot = next;
    },
    /** One step per swipe or wheel notch: a trackpad swipe arrives as a long run of events. */
    scroll(deltaY: number, nowMs: number): void {
      if (!deltaY) return;
      if (nowMs - scrolledAt > SWIPE_GAP_MS) slot = (slot + Math.sign(deltaY) + count) % count;
      scrolledAt = nowMs;
    },
    reset(): void {
      slot = start;
    },
  };
}
