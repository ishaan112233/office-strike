/** Which of the carried throwables is in hand. */
export function createItemSelect() {
  let kinds: string[] = [];
  let chosen = '';
  return {
    /** what the player carries now; when the chosen kind runs out, the one after it is taken */
    carry(items: string[]): void {
      const now = [...new Set(items)];
      if (!now.includes(chosen)) chosen = kinds.slice(kinds.indexOf(chosen) + 1).find((k) => now.includes(k)) ?? now[0] ?? '';
      kinds = now;
    },
    current: (): string => chosen,
    next(): void {
      if (kinds.length) chosen = kinds[(kinds.indexOf(chosen) + 1) % kinds.length]!;
    },
  };
}
