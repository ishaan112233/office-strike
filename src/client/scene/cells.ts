/** Splits things into square patches of ground, so each patch can be left out when it is not in view. */
export function splitByArea<T extends { pos: { x: number; z: number } }>(items: T[], size: number): T[][] {
  const patches = new Map<string, T[]>();
  for (const item of items) {
    const key = `${Math.floor(item.pos.x / size)},${Math.floor(item.pos.z / size)}`;
    patches.set(key, [...(patches.get(key) ?? []), item]);
  }
  return [...patches.values()];
}
