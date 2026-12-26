import { expect, it } from 'vitest';
import { createBot, type Kit } from '../../src/bots/bot';
import { createPathFinder } from '../../src/bots/nav/findPath';
import { createWalkGrid } from '../../src/bots/nav/walkGrid';
import { createPlanner } from '../../src/bots/nav/walker';
import { difficulties } from '../../src/content/difficulties';
import { weapons } from '../../src/content/weapons';
import type { PlayerSnapshot, Snapshot } from '../../src/core/types';
import { yard } from './helpers';

const grid = createWalkGrid(yard().boxes);
const kit = { weapons: weapons.all(), planner: createPlanner(grid, createPathFinder(grid)) } as unknown as Kit;
const me = { id: 'bot:1', alive: true, pos: { x: 0, y: 0, z: 0 }, grounded: true, climb: null, crouched: false, weapon: 'rifle', ammo: 30 } as unknown as PlayerSnapshot;

it.each(difficulties.all())('a $name bot is kicked by its own shots, though it pulls back against part of it', (skill) => {
  const bot = createBot({ id: 'bot:1', skill, primary: 'rifle', kit, random: () => 0.5 });
  const level = bot.command(me, 0, 1 / 60)!.pitch;
  bot.hear({ type: 'shot', by: 'bot:1', weapon: 'rifle', pos: me.pos }, me, {} as Snapshot, 0);
  const kicked = bot.command(me, 0.05, 0.05)!.pitch - level;
  const full = (weapons.get('rifle').recoil.pattern[0]![0] * Math.PI) / 180;
  expect(kicked).toBeGreaterThan(0);
  expect(kicked).toBeLessThan(full);
});
