/**
 * Everything the menus need for a screen that is touched: the on-screen controls, the player's HUD layout
 * and its editor, the install popup, and what a phone does to a running match.
 */
import type { MapDef } from '../core/types';
import { stillPage } from './device/lifecycle';
import type { PlayGate } from './device/playGate';
import { applyLayout } from './hudLayout/apply';
import { createHudEditor } from './hudLayout/editor';
import { showSampleHud } from './hudLayout/sample';
import { createLayoutStore } from './hudLayout/store';
import { createInstallSheet } from './install/sheet';
import { roomCodeIn } from './roomCode';
import type { Assets } from './scene/assets';
import { deviceMode } from './settings';
import { buildTouchLayer } from './touch/layer';

export interface PhoneOptions {
  gate: PlayGate;
  assets: Promise<Assets>;
  map: () => MapDef;
  inMatch: () => boolean;
  /** shows a menu page, or none */
  show: (page: string | null) => void;
  /** the page to come back to when the editor closes */
  home: () => string;
}

export function createPhone({ gate, assets, map, inMatch, show, home }: PhoneOptions) {
  const hud = document.getElementById('hud')!;
  buildTouchLayer(hud);
  stillPage();
  const store = createLayoutStore(localStorage, deviceMode);
  const apply = () => applyLayout(store.layout());
  const editor = createHudEditor({
    store,
    touch: gate.touch,
    show: () => showSampleHud(loaded!, map(), inMatch(), gate.touch()),
    onClose: () => show(home()),
  });
  let loaded: Assets | null = null;

  /** the style sheets ask these two classes what to show */
  function mode(): void {
    document.body.classList.toggle('touch', gate.touch());
    apply();
  }
  mode();
  for (const type of ['resize', 'orientationchange']) addEventListener(type, () => requestAnimationFrame(apply));
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && editor.isOpen()) editor.close(); });
  gate.onChange((playing) => {
    document.body.classList.toggle('playing', playing);
    // parts have a size only once they are on screen
    if (playing) requestAnimationFrame(apply);
  });

  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-hud-editor]')) {
    button.addEventListener('click', () => {
      button.disabled = true; // the pictures are still coming
      void assets.then((ready) => {
        loaded = ready;
        show(null);
        editor.open();
      }).finally(() => { button.disabled = false; });
    });
  }

  const linked = location.pathname.startsWith('/r/') ? roomCodeIn(location.pathname) : '';
  createInstallSheet(document.querySelectorAll<HTMLElement>('[data-install]'), linked);

  return { apply, mode, closeEditor: editor.close };
}
export type Phone = ReturnType<typeof createPhone>;
