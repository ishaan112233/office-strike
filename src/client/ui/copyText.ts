/**
 * Puts text on the clipboard, and says whether it got there. A page served over plain http (a match on a
 * LAN address) has no clipboard object, so the older way is tried too.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const box = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
    box.style.cssText = 'position:fixed;opacity:0';
    document.body.append(box);
    box.select();
    box.setSelectionRange(0, text.length); // iPhone needs the range said outright
    const copied = document.execCommand('copy');
    box.remove();
    return copied;
  }
}
