import { GRENADE_IDS } from '../content/grenades';
import { weapons } from '../content/weapons';
import type { InputCmd } from '../core/types';
import { createAim } from './aim';
import { grenadeAction, weaponAction } from './controls/actions';
import { actionFor } from './controls/bindings';
import { createItemSelect } from './itemSelect';
import { keys } from './controls/keys';
import { settings } from './settings';
import { createWeaponSelect } from './weaponSelect';

const SENSITIVITY = 0.0022;

export function createInput(canvas: HTMLCanvasElement, startSlot: number) {
  const down = new Set<string>(); // the bound keys and mouse buttons held now
  let yaw = 0;
  let pitch = 0;
  const aim = createAim();
  const hands = weapons.all().length; // the slot after the last gun
  const weapon = createWeaponSelect(hands + 1, startSlot);
  const item = createItemSelect();
  let gunsEmpty = false;
  let winding = false; // fire held with an item in hand: the aim line shows, letting go throws
  let toss = ''; // the item thrown now
  let reload = false;
  let grenade = '';
  let tossing = ''; // a grenade key held down: the aim line shows, letting go throws
  let use = false;
  let jump = false;
  let clicked = false;
  const locked = () => document.pointerLockElement === canvas;
  const held = (action: string) => keys.all()[action]?.some((code) => down.has(code)) ?? false;
  const release = () => { down.clear(); tossing = ''; winding = false; aim.reset(); };
  const inHands = () => weapon.slot() === hands;
  /** sights are for guns */
  const sighting = () => !inHands() && aim.active();
  /** switching away puts the item back without throwing it */
  const settle = () => { if (!inHands()) winding = false; };

  /** what happens the moment a key goes down; held actions are read each tick instead */
  const onPress: Record<string, () => void> = {
    fire: () => {
      if (inHands()) winding = item.current() !== '';
      else clicked = true; // a click shorter than one tick must still fire
    },
    throwables: () => { if (inHands()) item.next(); else weapon.pick(hands); },
    reload: () => { reload = true; },
    loot: () => { use = true; },
    jump: () => { jump = true; },
    ...Object.fromEntries(weapons.all().map((w, slot) => [weaponAction(w.id), () => { weapon.pick(slot); settle(); }])),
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
    if (winding && actionFor(keys.all(), code) === 'fire' && !held('fire')) {
      toss = item.current();
      winding = false;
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
  addEventListener('wheel', (e) => {
    if (!locked()) return;
    e.preventDefault(); // a sideways swipe must not go back a page
    weapon.scroll(e.deltaX, e.deltaY, e.timeStamp);
    settle();
  }, { passive: false });
  addEventListener('mousemove', (e) => {
    if (!locked()) return;
    const speed = SENSITIVITY * settings.sensitivity * (sighting() ? 0.45 : 1);
    yaw -= e.movementX * speed;
    pitch = Math.max(-1.55, Math.min(1.55, pitch - e.movementY * speed));
  });

  const axis = (plus: string, minus: string) => Number(held(plus)) - Number(held(minus));

  return {
    locked,
    look: () => ({ yaw, pitch, aiming: sighting() }),
    /** what the host says the player carries. Running out of rounds in every gun brings out the items. */
    carry(items: string[], noRounds: boolean): void {
      item.carry(items);
      const out = noRounds && items.length > 0;
      if (out && !gunsEmpty) weapon.pick(hands);
      gunsEmpty = out;
    },
    /** the throwable being aimed, or '' */
    winding: () => (winding ? item.current() : ''),
    face(angle: number): void {
      yaw = angle;
      pitch = 0;
      weapon.reset(); // a fresh spawn starts with the chosen weapon
      tossing = ''; // a key held through death must not throw the new life's grenade
      winding = false;
      toss = '';
      gunsEmpty = false;
    },
    held,
    /** the grenade being aimed, or '' */
    tossing: () => tossing,
    command(seq: number, viewTimeMs: number): InputCmd {
      const fire = !inHands() && (held('fire') || clicked); // winding up a throw is not firing
      clicked = false;
      const cmd = {
        seq,
        viewTimeMs,
        yaw,
        pitch,
        moveX: axis('right', 'left'),
        moveZ: axis('forward', 'back'),
        sprint: !held('walk'), // running is the normal pace
        crouch: held('crouch'),
        fire,
        aim: sighting(),
        reload,
        slot: weapon.slot(),
        item: toss || item.current(),
        toss: toss !== '',
        grenade,
        use,
        jump,
      };
      reload = false;
      grenade = '';
      toss = '';
      use = false;
      jump = false;
      return cmd;
    },
  };
}
