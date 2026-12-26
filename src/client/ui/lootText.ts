/** What a looted bag gave, shown in the middle of the screen. */
export const lootText = (health: number): string =>
  [...(health > 0 ? [`+${health} health`] : []), 'ammo', 'grenades'].join(' · ');
