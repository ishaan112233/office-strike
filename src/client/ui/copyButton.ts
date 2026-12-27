/** A button that copies, and says for a moment how that went before showing its own name again. */
import { copyText } from './copyText';

const SHOWN_MS = 2000;

export function createCopyButton(button: HTMLElement, text: () => string, failed = 'Copy the link above'): void {
  const name = button.textContent!;
  let back = 0;
  button.addEventListener('click', () => {
    void copyText(text()).then((copied) => {
      button.textContent = copied ? 'Link copied' : failed;
      clearTimeout(back);
      back = window.setTimeout(() => { button.textContent = name; }, SHOWN_MS);
    });
  });
}
