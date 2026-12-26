import { describe, expect, it } from 'vitest';
import { createItemSelect } from '../../src/client/itemSelect';
import { countItems } from '../../src/client/ui/countItems';

describe('the throwable in hand', () => {
  it('steps through the kinds carried, skipping repeats, and goes round', () => {
    const select = createItemSelect();
    select.carry(['banana', 'banana', 'brick', 'duck']);
    const seen = [select.current()];
    for (let i = 0; i < 3; i++) { select.next(); seen.push(select.current()); }
    expect(seen).toEqual(['banana', 'brick', 'duck', 'banana']);
  });
  it('moves on when the chosen kind runs out, and is empty when all are gone', () => {
    const select = createItemSelect();
    select.carry(['banana', 'brick']);
    select.next();
    select.carry(['banana']);
    expect(select.current()).toBe('banana');
    select.carry([]);
    select.next();
    expect(select.current()).toBe('');
  });
});
it('counts what is carried, one entry per kind in the order first held', () => {
  expect(countItems(['banana', 'brick', 'banana'])).toEqual([['banana', 2], ['brick', 1]]);
});
