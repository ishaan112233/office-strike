/** Scope state: a key toggles it, the right mouse button holds it. */
export function createAim() {
  let toggled = false;
  let held = false;
  return {
    active: () => toggled || held,
    toggle(): void {
      toggled = !toggled;
    },
    hold(down: boolean): void {
      held = down;
    },
    reset(): void {
      toggled = held = false;
    },
  };
}
