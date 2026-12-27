/**
 * Whether the player is in the fight: the mouse is held (desktop), or the screen controls are on (touch,
 * where there is no mouse to hold). Menus, input and the game ask here, never the browser.
 */
import type { ControlMode } from './mode';

export interface PlayGate {
  playing(): boolean;
  touch(): boolean;
  /** call from a click or a tap */
  enter(): void;
  leave(): void;
  onChange(fn: (playing: boolean) => void): () => void;
}

export function createPlayGate(canvas: HTMLCanvasElement, mode: () => ControlMode, page: Document = document): PlayGate {
  const listeners = new Set<(playing: boolean) => void>();
  let switched = false;
  const touch = () => mode() === 'touch';
  const playing = () => (touch() ? switched : page.pointerLockElement === canvas);
  const tell = () => { for (const fn of [...listeners]) fn(playing()); };
  const flip = (on: boolean) => {
    if (switched === on) return;
    switched = on;
    tell();
  };
  page.addEventListener('pointerlockchange', () => { if (!touch()) tell(); });

  return {
    playing,
    touch,
    enter(): void {
      if (touch()) flip(true);
      else void canvas.requestPointerLock();
    },
    leave(): void {
      if (touch()) flip(false);
      else if (page.pointerLockElement) page.exitPointerLock();
    },
    onChange(fn) {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
  };
}
