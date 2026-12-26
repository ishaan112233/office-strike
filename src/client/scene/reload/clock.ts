/**
 * How far along the reload in hand is. The host only says whether a gun is reloading, so the time is
 * counted from the first snapshot that says so.
 */
export function createReloadClock() {
  let gun = '';
  let since = 0;
  let length = 0;
  return {
    /** call for every snapshot */
    note(weapon: string, reloading: boolean, reloadSec: number, nowMs: number): void {
      if (!reloading) length = 0;
      else if (!length || weapon !== gun) [gun, since, length] = [weapon, nowMs, reloadSec * 1000];
    },
    /** 0..1, or null when nothing is reloading */
    progress: (nowMs: number): number | null => (length ? Math.min(1, Math.max(0, (nowMs - since) / length)) : null),
  };
}
