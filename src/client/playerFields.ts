/**
 * The player's name. Every form that needs it gets its own copy of the field from one template, and the
 * copies always show the same thing.
 */
export type PlayerFields = { name(): string };

export function createPlayerFields(template: HTMLTemplateElement, slots: Iterable<Element>, initialName: string): PlayerFields {
  const names: HTMLInputElement[] = [];
  for (const slot of slots) {
    const copy = template.content.cloneNode(true) as DocumentFragment;
    names.push(...copy.querySelectorAll<HTMLInputElement>('[data-player-name]'));
    slot.replaceWith(copy);
  }

  for (const input of names) {
    input.value = initialName;
    input.addEventListener('input', () => {
      for (const other of names) if (other !== input) other.value = input.value;
    });
  }

  return { name: () => names[0]?.value.trim() || 'Player' };
}
