/**
 * The bots of one match. It keeps the match filled, lets the bots think in turns so their work is spread
 * over the ticks, and gives the match their input. It uses only what the match already offers a player.
 */
import { createBoxIndex } from '../core/boxIndex';
import { BOT_FILL } from '../core/constants';
import type { Grenades } from '../core/grenades';
import type { Arsenal, Match } from '../core/match';
import { kdRatio } from '../core/ranking';
import type { Throwables } from '../core/throwables';
import type { MapDef, MatchEvent, PlayerId, PlayerSnapshot, Snapshot, Vec3 } from '../core/types';
import { createBot, type Bot, type Kit } from './bot';
import { BOT_NAMES } from './names';
import { createPathFinder } from './nav/findPath';
import { createWalkGrid, type WalkGrid } from './nav/walkGrid';
import { createPlanner } from './nav/walker';
import { createSight } from './sight';
import type { Skill } from './skill';

export interface CrewOptions {
  match: Pick<Match, 'addPlayer' | 'removePlayer' | 'applyInput' | 'snapshot'>;
  map: MapDef;
  skill: Skill;
  weapons: Arsenal;
  /** the guns a bot may start with in hand */
  primaries: string[];
  grenades: Grenades;
  throwables: Throwables;
  random?: () => number;
  size?: number;
}
export type Crew = ReturnType<typeof createCrew>;

/** each bot thinks once in this many ticks */
const THINK_EVERY = 6;
const LOOK_EVERY = 2;
const HIGH_M = 3;
const HIGH_SPOTS = 150;
/** a person who has not moved this far since appearing is still reading the menu, and is left alone */
const AWAKE_M = 0.6;

/** somewhere up high that can really be got to */
function highSpots(grid: WalkGrid, map: MapDef, random: () => number): Vec3[] {
  const reachable = grid.reachable(map.spawns.map((s) => grid.nodeAt(s)));
  const high: number[] = [];
  for (let n = 0; n < grid.size; n++) if (reachable[n] && !grid.tight[n] && grid.y(n) > HIGH_M) high.push(n);
  if (!high.length) return [];
  return Array.from({ length: HIGH_SPOTS }, () => grid.point(high[Math.floor(random() * high.length)]!));
}

export function createCrew({ match, map, skill, weapons, primaries, grenades, throwables, random = Math.random, size = BOT_FILL }: CrewOptions) {
  const grid = createWalkGrid(map.boxes);
  const people = new Map<PlayerId, { from: Vec3 | null; awake: boolean }>();
  const bots = new Map<PlayerId, { bot: Bot; name: string }>();
  const kit: Kit = {
    weapons: weapons.all(),
    grenades,
    throwables,
    clear: createSight(map),
    near: createBoxIndex(map.boxes),
    planner: createPlanner(grid, createPathFinder(grid)),
    places: { spawns: map.spawns, high: highSpots(grid, map, random) },
    noticeable: (id) => bots.has(id) || !!people.get(id)?.awake,
  };
  let made = 0;
  let ticks = 0;
  let now = 0;
  let snap: Snapshot | null = null;

  function refresh(): Snapshot {
    snap = match.snapshot();
    for (const p of snap.players) {
      if (bots.has(p.id) || !p.alive) continue;
      const person = people.get(p.id) ?? { from: null, awake: false };
      people.set(p.id, person);
      person.from ??= { ...p.pos };
      if (Math.hypot(p.pos.x - person.from.x, p.pos.z - person.from.z) > AWAKE_M) person.awake = true;
    }
    return snap;
  }

  function add(): void {
    const id = `bot:${++made}`;
    const used = new Set([...bots.values()].map((b) => b.name));
    const free = BOT_NAMES.filter((n) => !used.has(n));
    const name = free[Math.floor(random() * free.length)] ?? String(made);
    const primary = primaries[random() < 0.7 ? 0 : primaries.length - 1]!;
    match.addPlayer(id, `BOT ${name}`, primary, true);
    bots.set(id, { bot: createBot({ id, skill, primary, kit, random }), name });
    snap = null;
  }

  /** the one missed least: somebody already dead, otherwise the one doing worst */
  function drop(): void {
    const standing = refresh().players.filter((p) => bots.has(p.id));
    const order = (a: PlayerSnapshot, b: PlayerSnapshot) => Number(a.alive) - Number(b.alive) || kdRatio(a) - kdRatio(b) || a.kills - b.kills;
    const id = standing.sort(order)[0]!.id;
    bots.delete(id);
    match.removePlayer(id);
    snap = null;
  }

  return {
    /** Adds or removes bots so that together with `humans` the match holds `size` players. */
    fill(humans: number): void {
      const wanted = Math.max(0, size - humans);
      while (bots.size > wanted) drop();
      while (bots.size < wanted) add();
    },
    /** call once per tick, before the match moves */
    tick(dt: number): void {
      now += dt;
      ticks++;
      const seen = !snap || ticks % LOOK_EVERY === 0 ? refresh() : snap;
      if (seen.remainingSec === 0) return;
      const mine = new Map(seen.players.map((p) => [p.id, p]));
      let turn = 0;
      for (const [id, { bot }] of bots) {
        const me = mine.get(id);
        if (!me) continue;
        if ((ticks + turn++) % THINK_EVERY === 0) bot.think(seen, me, now);
        const cmd = bot.command(me, now, dt);
        // aimed at where people are now, so the match never needs to look back in time for a bot
        if (cmd) match.applyInput(id, { ...cmd, viewTimeMs: (now + dt) * 1000 });
      }
      kit.planner.run();
    },
    /** what happened in the match this tick */
    hear(events: MatchEvent[]): void {
      if (!events.length || !snap) return;
      const mine = new Map(snap.players.map((p) => [p.id, p]));
      for (const event of events) {
        if (event.type === 'respawn' && people.has(event.id)) people.get(event.id)!.from = null;
        if (event.type === 'shot' || event.type === 'throw') {
          const person = people.get(event.by);
          if (person) person.awake = true;
        }
        for (const [id, { bot }] of bots) {
          const me = mine.get(id);
          if (me) bot.hear(event, me, snap, now);
        }
      }
    },
  };
}
