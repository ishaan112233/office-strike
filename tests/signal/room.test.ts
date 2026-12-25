import { expect, it } from 'vitest';
import { makeCode, Room } from '../../signal/room';

it('takes 16 peers, host included, and refuses the 17th', () => {
  const room = new Room();
  for (let i = 0; i < 16; i++) expect(room.join(`p${i}`)).toEqual({ ok: true });
  expect(room.join('p16')).toEqual({ ok: false, reason: 'full' });
  room.leave('p3');
  expect(room.join('p16')).toEqual({ ok: true });
});
it('refuses joins after close', () => {
  const room = new Room();
  room.close();
  expect(room.join('a')).toEqual({ ok: false, reason: 'closed' });
});
it('does not let a kicked peer rejoin', () => {
  const room = new Room();
  room.join('a');
  room.kick('a');
  expect(room.join('a')).toEqual({ ok: false, reason: 'closed' });
});
it('makes 6 character codes without look-alike characters', () => {
  for (const r of [0, 0.5, 0.999999]) expect(makeCode(() => r)).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/);
});
