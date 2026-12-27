/** A room code from whatever was typed or pasted: the code itself, or a whole invite link. */
export function roomCodeIn(text: string): string {
  const link = /\/r\/([A-Za-z2-9]{6})(?![A-Za-z0-9])/.exec(text)?.[1];
  return (link ?? text.trim()).toUpperCase().slice(0, 6);
}
