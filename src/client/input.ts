import { GRENADE_IDS } from '../content/grenades';
import type { InputCmd } from '../core/types';
import { createAim } from './aim';
import { grenadeAction } from './controls/actions';
import { actionFor } from './controls/bindings';
import { keys } from './controls/keys';
import { settings } from './settings';

const SENSITIVITY = 0.0022;

export function createInput(canvas: HTMLCanvasElement) {
  const down = new Set<string>(); // the bound keys and mouse buttons held now
  let yaw = 0;
  let pitch = 0;
  const aim = createAim();
  let slot = 0;
  let reload = false;
  let grenade = '';
  let tossing = ''; // a grenade key held down: the aim line shows, letting go throws
  let use = false;
  let jump = false;
  let clicked = false;
  const locked = () => document.pointerLockElement === canvas;
  const held = (action: string) => keys.all()[action]?.some((code) => down.has(code)) ?? false;
  const release = () => { down.clear(); tossing = ''; aim.reset(); };
  const select = (next: number) => {
    slot = next;
  };

  /** what happens the moment a key goes down; held actions are read each tick instead */
  const onPress: Record<string, () => void> = {
    fire: () => { clicked = true; }, // a click shorter than one tick must still fire
    reload: () => { reload = true; },
    loot: () => { use = true; },
    jump: () => { jump = true; },
    primary: () => select(0),
    secondary: () => select(1),
    ...Object.fromEntries(GRENADE_IDS.map((id) => [grenadeAction(id), () => { tossing = id; }])),
  };
  /** Returns true when the game used the key, so the browser should not. */
  function press(code: string, repeat: boolean): boolean {
    const action = locked() ? actionFor(keys.all(), code) : undefined;
    if (!action) return false;
    down.add(code);
    if (action === 'aim') aim.hold(code, true);
    if (!repeat) onPress[action]?.();
    return true;
  }
  function letGo(code: string): void {
    down.delete(code);
    aim.hold(code, false);
    if (tossing && actionFor(keys.all(), code) === grenadeAction(tossing) && !held(grenadeAction(tossing))) {
      grenade = tossing;
      tossing = '';
    }
  }

  canvas.addEventListener('click', () => void canvas.requestPointerLock());
  addEventListener('keydown', (e) => {
    if (press(e.code, e.repeat)) e.preventDefault(); // or Tab and Space would press menu buttons
  });
  addEventListener('keyup', (e) => {
    letGo(e.code);
    // macOS sends no key-up for keys let go while Command is down, so let go of everything
    if (e.key === 'Meta') release();
  });
  addEventListener('blur', release);
  document.addEventListener('pointerlockchange', () => { if (!locked()) release(); });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('mousedown', (e) => {
    if (press(`Mouse${e.button}`, false)) e.preventDefault(); // no middle button scrolling
  });
  addEventListener('mouseup', (e) => {
    if (locked() && e.button > 2) e.preventDefault(); // side buttons would leave the page
    letGo(`Mouse${e.button}`);
  });
  addEventListener('wheel', (e) => { if (locked() && e.deltaY) select(e.deltaY > 0 ? 1 : 0); });
  addEventListener('mousemove', (e) => {
    if (!locked()) return;
    const speed = SENSITIVITY * settings.sensitivity * (aim.active() ? 0.45 : 1);
    yaw -= e.movementX * speed;
    pitch = Math.max(-1.55, Math.min(1.55, pitch - e.movementY * speed));
  });

  const axis = (plus: string, minus: string) => Number(held(plus)) - Number(held(minus));

  return {
    locked,
    look: () => ({ yaw, pitch, aiming: aim.active() }),
    face(angle: number): void {
      yaw = angle;
      pitch = 0;
      slot = 0; // a fresh spawn starts with the main gun
      tossing = ''; // a key held through death must not throw the new life's grenade
    },
    held,
    /** the grenade being aimed, or '' */
    tossing: () => tossing,
    command(seq: number, viewTimeMs: number): InputCmd {
      const fire = held('fire') || clicked;
      clicked = false;
      const cmd = {
        seq,
        viewTimeMs,
        yaw,
        pitch,
        moveX: axis('right', 'left'),
        moveZ: axis('forward', 'back'),
        sprint: held('sprint'),
        crouch: held('crouch'),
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
