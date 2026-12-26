import { expect, it } from 'vitest';
import { lootText } from '../../src/client/ui/lootText';

it('says how much health the bag gave', () => {
  expect(lootText(40)).toBe('+40 health · ammo · grenades');
});
it('does not claim health when already full', () => {
  expect(lootText(0)).toBe('ammo · grenades');
});
