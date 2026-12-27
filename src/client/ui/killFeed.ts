/** The list of who has just killed whom, each line led by a small picture of what did it. */
import { heldName } from './heldName';

/** how long a line stays up */
const SHOWN_MS = 6000;

/** `picture` draws a gun, grenade or item by its id, so a new one needs nothing here. A `shownMs` of 0 keeps each line. */
export function createKillFeed(list: HTMLElement, picture: (id: string) => HTMLCanvasElement | null, shownMs = SHOWN_MS) {
  // drawing one walks the whole model, so each is drawn once and then copied as an image
  const pictures = new Map<string, { src: string; width: string } | null>();

  function icon(weapon: string): HTMLImageElement | string {
    if (!pictures.has(weapon)) {
      const drawn = picture(weapon);
      pictures.set(weapon, drawn && { src: drawn.toDataURL(), width: drawn.style.width });
    }
    const known = pictures.get(weapon);
    if (!known) return `[${heldName(weapon)}] `;
    const image = document.createElement('img');
    image.src = known.src;
    image.style.width = known.width;
    image.alt = heldName(weapon);
    return image;
  }

  list.replaceChildren();
  return {
    add(weapon: string, killer: string, victim: string, mine: boolean): void {
      const line = document.createElement('div');
      // as text, never as markup: the names are whatever players typed
      line.append(icon(weapon), `${killer}  ⌖  ${victim}`);
      if (mine) line.className = 'me';
      list.prepend(line);
      if (shownMs > 0) setTimeout(() => line.remove(), shownMs);
    },
  };
}
