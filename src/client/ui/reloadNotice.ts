/** Failures that only a reload mends get a button for it: an app on the home screen has no reload of its own. */
const ID = 'reloadNotice';

export const hideReloadNotice = (): void => document.getElementById(ID)?.remove();

export function showReloadNotice(text: string): void {
  hideReloadNotice();
  const box = Object.assign(document.createElement('div'), { id: ID });
  box.setAttribute('role', 'alert');
  const words = document.createElement('p');
  words.textContent = text;
  const button = Object.assign(document.createElement('button'), { textContent: 'Reload', className: 'primary' });
  button.addEventListener('click', () => location.reload());
  box.append(words, button);
  document.body.append(box);
}

/** a phone short of memory takes the graphics away; Three.js carries on if the browser gives them back */
export function watchGraphics(canvas: HTMLElement): void {
  canvas.addEventListener('webglcontextlost', () => showReloadNotice('The graphics stopped. Reload to play again.'));
  canvas.addEventListener('webglcontextrestored', hideReloadNotice);
}
