/**
 * The player's name and starting gun. Every form that needs them gets its own copy of the fields
 * from one template, and the copies always show the same thing.
 */
export type PlayerFields = { name(): string; weapon(): string };

export function createPlayerFields(
  template: HTMLTemplateElement,
  slots: Iterable<Element>,
  initial: { name: string; weapon: string },
): PlayerFields {
  const names: HTMLInputElement[] = [];
  const guns: HTMLElement[] = [];
  for (const slot of slots) {
    const copy = template.content.cloneNode(true) as DocumentFragment;
    names.push(...copy.querySelectorAll<HTMLInputElement>('[data-player-name]'));
    guns.push(...copy.querySelectorAll<HTMLElement>('[data-weapon]'));
    slot.replaceWith(copy);
  }

  let weapon = initial.weapon;
  const pick = (id: string) => {
    weapon = id;
    for (const gun of guns) gun.classList.toggle('picked', gun.dataset.weapon === id);
  };
  for (const gun of guns) gun.addEventListener('click', () => pick(gun.dataset.weapon!));
  pick(initial.weapon);

  for (const input of names) {
    input.value = initial.name;
    input.addEventListener('input', () => {
      for (const other of names) if (other !== input) other.value = input.value;
    });
  }

  return { name: () => names[0]?.value.trim() || 'Player', weapon: () => weapon };
}
