import { GRENADE_IDS } from '../content/grenades';
import { weapons } from '../content/weapons';
import { AIMED_RECOIL } from '../content/weapons/handling';
import { handKinds } from '../core/hand';
import { createRecoil } from '../core/recoil';
import type { InputCmd, PlayerSnapshot } from '../core/types';
import { createAim } from './aim';
import { grenadeAction, weaponAction } from './controls/actions';
import { actionFor } from './controls/bindings';
import { createItemSelect } from './itemSelect';
import { keys } from './controls/keys';
import { settings } from './settings';
import { createWeaponSelect } from './weaponSelect';

const SENSITIVITY = 0.0022;
const MAX_PITCH = 1.55;
const level = (pitch: number) => Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pitch));

export function createInput(canvas: HTMLCanvasElement, startSlot: number) {
  const down = new Set<string>(); // the bound keys and mouse buttons held now
  let yaw = 0;
  let pitch = 0;
  const recoil = createRecoil();
  let settledAt = performance.now();
  const aim = createAim();
  const hands = weapons.all().length; // the slot after the last gun: a grenade or a throwable
  const item = createItemSelect();
  const weapon = createWeaponSelect(hands + 1, startSlot, (slot) => slot !== hands || item.current() !== '');
  let gunsEmpty = false;
  let winding = false; // fire held with a grenade or item in hand: the landing mark shows, letting go throws
  let toss = ''; // the item thrown now
  let reload = false;
  let grenade = '';
  let tossing = ''; // a grenade key held down: the landing mark shows, letting go throws
  let use = false;
  let jump = false;
  let clicked = false;
  const locked = () => document.pointerLockElement === canvas;
  const held = (action: string) => keys.all()[action]?.some((code) => down.has(code)) ?? false;
  const release = () => { down.clear(); tossing = ''; winding = false; aim.reset(); };
  const inHands = () => weapon.slot() === hands;
  const isGrenade = (id: string) => GRENADE_IDS.includes(id);
  /** sights are for guns */
  const sighting = () => !inHands() && aim.active();
  /** where the player sees, which is where a shot fired now would go: their aim, pushed by the recoil */
  const look = () => {
    const now = performance.now();
    recoil.step((now - settledAt) / 1000);
    settledAt = now;
    return { yaw: yaw + recoil.yaw, pitch: level(pitch + recoil.pitch), aiming: sighting() };
  };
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
      if (isGrenade(item.current())) grenade = item.current();
      else toss = item.current();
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
    const own = recoil.counter({ yaw: -e.movementX * speed, pitch: -e.movementY * speed });
    yaw += own.yaw;
    pitch = level(pitch + own.pitch);
  });

  const axis = (plus: string, minus: string) => Number(held(plus)) - Number(held(minus));

  return {
    locked,
    look,
    /** the host says a shot of mine has gone off */
    kick(weaponId: string): void {
      look(); // bring the last kick up to date first
      recoil.kick(weapons.get(weaponId).recoil, sighting() ? AIMED_RECOIL : 1);
    },
    /** what the host says the player carries. Running out of rounds in every gun brings out the items. */
    carry(me: Pick<PlayerSnapshot, 'grenades' | 'items' | 'gunsEmpty'>): void {
      const chosen = item.current();
      item.carry(handKinds(GRENADE_IDS, me.grenades, me.items));
      if (item.current() !== chosen) winding = false; // never throw what the player was not aiming
      if (inHands() && !item.current()) weapon.back(); // the last one is gone: the gun comes out again
      const out = me.gunsEmpty && me.items.length > 0;
      if (out && !gunsEmpty) weapon.pick(hands);
      gunsEmpty = out;
    },
    /** the grenade or item the hand holds, or would hold */
    chosen: (): string => item.current(),
    /** the throwable being aimed from the hand, or '' */
    winding: () => (winding && !isGrenade(item.current()) ? item.current() : ''),
    face(angle: number): void {
      yaw = angle;
      pitch = 0;
      recoil.reset();
      weapon.reset(); // a fresh spawn starts with the chosen weapon
      tossing = ''; // a key held through death must not throw the new life's grenade
      winding = false;
      toss = '';
      gunsEmpty = false;
    },
    held,
    /** the grenade being aimed, by its own key or from the hand, or '' */
    tossing: () => tossing || (winding && isGrenade(item.current()) ? item.current() : ''),
    command(seq: number, viewTimeMs: number): InputCmd {
      const fire = !inHands() && (held('fire') || clicked); // winding up a throw is not firing
      clicked = false;
      const view = look();
      const cmd = {
        seq,
        viewTimeMs,
        yaw: view.yaw,
        pitch: view.pitch,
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
