/** Scope state: on for exactly as long as any aim key or button is held down. */
export function createAim() {
  const held = new Set<string>();
  return {
    active: () => held.size > 0,
    hold(source: string, down: boolean): void {
      if (down) held.add(source);
      else held.delete(source);
    },
    reset(): void {
      held.clear();
    },
  };
}
