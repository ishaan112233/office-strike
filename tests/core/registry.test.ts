import { expect, it } from 'vitest';
import { createRegistry } from '../../src/core/registry';

it('rejects a duplicate id', () => {
  const r = createRegistry<{ id: string }>();
  r.register({ id: 'a' });
  expect(() => r.register({ id: 'a' })).toThrow('duplicate id: a');
});
it('returns registered items and throws on unknown ids', () => {
  const r = createRegistry<{ id: string }>();
  r.register({ id: 'a' });
  expect(r.get('a').id).toBe('a');
  expect(r.all()).toHaveLength(1);
  expect(() => r.get('b')).toThrow('unknown id: b');
});
