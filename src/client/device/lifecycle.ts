/**
 * What a phone does that a laptop does not: the screen sleeps, a call or another app takes over, the back
 * button leaves the page, and pinches and long presses move the page under the player's thumbs.
 */
import type { PlayGate } from './playGate';

interface Lock { release(): Promise<void> }
type WakeLock = { request(kind: 'screen'): Promise<Lock> };

/** holds the screen on from now until the page is left; a browser may refuse, and that is all right */
export function keepAwake(page: Document = document): void {
  const wake = (navigator as { wakeLock?: WakeLock }).wakeLock;
  if (!wake) return;
  const ask = () => {
    if (page.visibilityState === 'visible') void wake.request('screen').catch((error: unknown) => console.warn(error));
  };
  page.addEventListener('visibilitychange', ask); // the lock is lost each time the page is hidden
  ask();
}

/** full screen and sideways where the browser allows it (Android); call from a tap */
function takeScreen(page: Document): void {
  if (!page.fullscreenEnabled) return;
  const turn = () => (screen.orientation as { lock?: (to: string) => Promise<void> } | undefined)?.lock?.('landscape');
  const full = page.fullscreenElement ? Promise.resolve() : page.documentElement.requestFullscreen({ navigationUI: 'hide' });
  void full.then(turn).catch((error: unknown) => console.warn(error));
}

export function createTouchLifecycle(gate: PlayGate, releaseAll: () => void, page: Document = document) {
  const off = new AbortController();
  const { signal } = off;
  const pause = () => { if (gate.touch()) gate.leave(); };

  page.addEventListener('visibilitychange', () => { if (page.visibilityState === 'hidden') pause(); }, { signal });
  addEventListener('pagehide', pause, { signal });
  // Android's back button leaves full screen first, and only then goes back
  page.addEventListener('fullscreenchange', () => { if (!page.fullscreenElement) pause(); }, { signal });
  addEventListener('popstate', pause, { signal });
  addEventListener('orientationchange', releaseAll, { signal });

  return {
    /** call from the tap that goes into the match */
    enter(): void {
      if (!gate.touch()) return;
      takeScreen(page);
      // one step of history, so that going back pauses instead of leaving the match
      if (!(history.state as { play?: boolean } | null)?.play) history.pushState({ play: true }, '');
    },
    dispose: () => off.abort(),
  };
}

/** no pinch zoom and no long-press menu over the game */
export function stillPage(page: Document = document): void {
  page.addEventListener('gesturestart', (e) => e.preventDefault()); // iPhone's pinch
  page.addEventListener('contextmenu', (e) => e.preventDefault());
}
