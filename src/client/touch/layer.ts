/** Builds the on-screen controls once. A match binds them; the HUD editor moves them. */
import { buttonElement, TOUCH_BUTTONS } from './buttons';
import { ICONS } from './icons';

export const STICK = 'touchStick';

function part(tag: string, id: string, className: string): HTMLElement {
  const el = document.createElement(tag);
  el.id = id;
  el.className = className;
  return el;
}

export function buildTouchLayer(before: Element): HTMLElement {
  const layer = part('div', 'touch', '');
  layer.hidden = true;
  const stick = part('div', STICK, 'tstick');
  stick.append(document.createElement('i'));
  const buttons = TOUCH_BUTTONS.map((b) => {
    const button = part('div', buttonElement(b.id), 'tbtn');
    button.dataset.touch = b.id;
    button.setAttribute('role', 'button');
    button.setAttribute('aria-label', b.label);
    button.innerHTML = b.icon; // our own drawings, never anyone's text
    if (b.grenade) button.append(document.createElement('b'));
    return button;
  });
  const cancel = part('div', 'touchCancel', '');
  cancel.innerHTML = ICONS.cancel;
  cancel.append('Cancel');
  cancel.hidden = true;
  layer.append(stick, ...buttons, cancel);
  before.before(layer); // under the HUD, whose few tappable parts must be reached first
  return layer;
}
