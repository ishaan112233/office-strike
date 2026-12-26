/** How many of each kind is carried, in the order first held. */
export function countItems(items: string[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const kind of items) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  return [...counts];
}
