import type { InputCmd } from '../core/types';
import { createAim } from './aim';
import { settings } from './settings';

const SENSITIVITY = 0.0022;
const GRENADE_KEYS: Record<string, string> = { KeyG: 'frag', KeyF: 'flash' };

export function createInput(canvas: HTMLCanvasElement) {
  const keys = new Set<string>();
  let yaw = 0;
  let pitch = 0;
  let firing = false;
  const aim = createAim();
  let slot = 0;
  let reload = false;
  let grenade = '';
  let tossing = ''; // a grenade key held down: the aim line shows, letting go throws
  let use = false;
  let jump = false;
  let clicked = false;
  const locked = () => document.pointerLockElement === canvas;
  const release = () => { keys.clear(); firing = false; tossing = ''; aim.reset(); };
  const select = (next: number) => {
    slot = next;
  };

  canvas.addEventListener('click', () => void canvas.requestPointerLock());
  addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (e.code === 'KeyQ' && locked()) aim.hold(e.code, true);
    if (e.code === 'Digit1') select(0);
    if (e.code === 'Digit2') select(1);
    if (e.code === 'KeyR') reload = true;
    if (e.code === 'KeyE') use = true;
    if (e.code === 'Space' && locked()) {
      e.preventDefault(); // or a focused menu button would be pressed
      if (!e.repeat) jump = true;
    }
    if (GRENADE_KEYS[e.code] && !e.repeat && locked()) tossing = GRENADE_KEYS[e.code]!;
    if (e.code === 'Tab' && locked()) e.preventDefault();
  });
  addEventListener('keyup', (e) => {
    keys.delete(e.code);
    aim.hold(e.code, false);
    // macOS sends no key-up for keys let go while Command is down, so let go of everything
    if (e.key === 'Meta') release();
    if (tossing && GRENADE_KEYS[e.code] === tossing) {
      grenade = tossing;
      tossing = '';
    }
  });
  addEventListener('blur', release);
  document.addEventListener('pointerlockchange', () => { if (!locked()) release(); });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('mousedown', (e) => {
    if (!locked()) return;
    if (e.button === 0) firing = clicked = true;
    if (e.button === 2) aim.hold('Mouse2', true);
  });
  addEventListener('mouseup', (e) => {
    if (e.button === 0) firing = false;
    if (e.button === 2) aim.hold('Mouse2', false);
  });
  addEventListener('wheel', (e) => { if (locked() && e.deltaY) select(e.deltaY > 0 ? 1 : 0); });
  addEventListener('mousemove', (e) => {
    if (!locked()) return;
    const speed = SENSITIVITY * settings.sensitivity * (aim.active() ? 0.45 : 1);
    yaw -= e.movementX * speed;
    pitch = Math.max(-1.55, Math.min(1.55, pitch - e.movementY * speed));
  });

  const axis = (plus: string, minus: string) => Number(keys.has(plus)) - Number(keys.has(minus));

  return {
    locked,
    look: () => ({ yaw, pitch, aiming: aim.active() }),
    face(angle: number): void {
      yaw = angle;
      pitch = 0;
      slot = 0; // a fresh spawn starts with the main gun
      tossing = ''; // a key held through death must not throw the new life's grenade
    },
    held: (code: string) => keys.has(code),
    /** the grenade being aimed, or '' */
    tossing: () => tossing,
    command(seq: number, viewTimeMs: number): InputCmd {
      // a click shorter than one tick must still fire
      const fire = firing || clicked;
      clicked = false;
      const cmd = {
        seq,
        viewTimeMs,
        yaw,
        pitch,
        moveX: axis('KeyD', 'KeyA'),
        moveZ: axis('KeyW', 'KeyS'),
        sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
        crouch: keys.has('KeyC'),
        fire,
        reload,
        slot,
        grenade,
        use,
        jump,
      };
      reload = false;
      grenade = '';
      use = false;
      jump = false;
      return cmd;
    },
  };
}
