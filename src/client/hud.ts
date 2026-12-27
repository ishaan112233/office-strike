import { weapons } from '../content/weapons';
import { MAX_HEALTH, RESPAWN_SEC } from '../core/constants';
import type { MapDef, MatchEvent, PlayerSnapshot, SightDef, Snapshot, Vec3 } from '../core/types';
import { kdRatio, rank } from '../core/ranking';
import { hint } from './controls/keys';
import type { Assets, GunId } from './scene/assets';
import { showsCrosshair, type AmmoSign } from './ui/ammoSign';
import { createInventory } from './ui/inventory';
import { lootText } from './ui/lootText';
import { createMinimap, type Shooter } from './ui/minimap';
import { createResults } from './ui/results';
import { silhouette } from './ui/silhouette';

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

/** the most room a picture takes in the inventory, in screen pixels */
const ROOM = { slot: [200, 56], badge: [24, 30] } as const;

/** Restarts a CSS animation on an element. */
function flash(el: HTMLElement): void {
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
}

export function createHud(map: MapDef, assets: Assets) {
  let glare = { until: 0, strength: 0 };
  const names = new Map<string, string>();
  const minimap = createMinimap(byId<HTMLCanvasElement>('minimap'), map);
  let myId = '';
  let diedAt = 0;
  let killedBy = '';
  let players: PlayerSnapshot[] = [];
  byId('hud').hidden = false;
  byId('kills').replaceChildren();
  const inventory = createInventory(
    {
      root: byId('loadout'), slots: byId('slots'), rounds: byId('rounds'), ammo: byId('ammoValue'), reserve: byId('ammoMax'),
      name: byId('weapon'), badge: byId('handBadge'), icon: byId('handIcon'), count: byId('handCount'),
    },
    weapons.all().map((w) => w.id),
    (id, place) => {
      const model = assets.guns[id as GunId]?.model ?? assets.grenades[id] ?? assets.items[id];
      const [width, height] = ROOM[place];
      return model ? silhouette(model, width, height) : null;
    },
  );

  const nameOf = (id: string) => names.get(id) ?? '?';
  const ranked = () => rank(players);
  const results = createResults();

  function scoreboard(open: boolean, title: string): void {
    const board = byId('board');
    board.hidden = !open;
    if (!open) return;
    byId('boardTitle').textContent = title;
    byId('rows').replaceChildren(
      ...ranked().map((p) => {
        const row = document.createElement('tr');
        if (p.id === myId) row.className = 'me';
        for (const value of [p.place, p.name, p.kills, p.deaths, kdRatio(p).toFixed(2)]) row.insertCell().textContent = String(value);
        return row;
      }),
    );
  }

  return {
    update(snap: Snapshot, me: PlayerSnapshot, showBoard: boolean, chosen: string): void {
      myId = me.id;
      players = snap.players;
      for (const p of snap.players) names.set(p.id, p.name);
      const health = Math.max(0, me.health);
      byId('healthValue').textContent = String(health); // not drawn: the bar says it
      byId('health').setAttribute('aria-valuenow', String(health));
      byId('healthBar').style.width = `${(health / MAX_HEALTH) * 100}%`;
      byId('healthBar').classList.toggle('low', health <= 35);
      inventory.update(me, chosen);
      byId('myKills').textContent = String(me.kills);
      byId('myDeaths').textContent = String(me.deaths);
      const left = Math.ceil(snap.remainingSec);
      byId('clock').textContent = clock(left);
      const best = ranked();
      byId('death').hidden = me.alive || left === 0;
      if (me.alive) diedAt = 0;
      else {
        diedAt ||= performance.now();
        byId('deathBy').textContent = killedBy ? `Killed by ${killedBy}` : 'You died';
        byId('respawn').textContent = `Respawn in ${Math.max(1, Math.ceil(RESPAWN_SEC - (performance.now() - diedAt) / 1000))}`;
      }
      scoreboard(showBoard && left > 0, `Scoreboard  ·  ${clock(left)}`);
      if (left === 0) results.show(best, myId);
    },
    events(events: MatchEvent[]): void {
      for (const e of events) {
        if (e.type === 'hit' && e.by === myId) flash(byId('hitmarker'));
        if (e.type === 'loot' && e.by === myId) {
          byId('banner').textContent = lootText(e.health);
          flash(byId('banner'));
        }
        if (e.type !== 'kill') continue;
        if (e.victim === myId) killedBy = nameOf(e.killer);
        const line = document.createElement('div');
        line.textContent = `${nameOf(e.killer)}  ⌖  ${nameOf(e.victim)}`;
        if (e.killer === myId) {
          line.className = 'me';
          byId('banner').textContent = `You killed ${nameOf(e.victim)}`;
          flash(byId('banner'));
        }
        byId('kills').prepend(line);
        setTimeout(() => line.remove(), 6000);
      }
    },
    /** red glow and an arrow towards where the shot came from */
    hurt(from: Vec3 | null, me: { x: number; z: number; yaw: number }): void {
      flash(byId('damage'));
      if (!from) return;
      const angle = Math.atan2(from.x - me.x, -(from.z - me.z)) + me.yaw;
      byId('direction').style.transform = `translate(-50%, -50%) rotate(${angle}rad)`;
      flash(byId('direction'));
    },
    frame(x: number, z: number, yaw: number, view: { sight: SightDef['kind'] | null; aiming: boolean; speed: number; loot: boolean; sign: AmmoSign; reloadDone: number | null; shooters: Shooter[] }): void {
      // why the gun will not fire, right where the player is looking
      const sign = byId('gunSign');
      sign.hidden = view.sign === null;
      sign.classList.toggle('empty', view.sign === 'empty');
      if (view.sign) byId('gunSignText').textContent = view.sign === 'empty' ? 'No ammo' : 'Reloading';
      sign.style.setProperty('--done', String(view.reloadDone ?? 0));
      byId('loot').hidden = !view.loot;
      if (view.loot) byId('loot').textContent = `Press ${hint('loot')} to loot`;
      byId('scope').hidden = view.sight !== 'scope';
      byId('redDot').hidden = view.sight !== 'dot';
      byId('cross').hidden = !showsCrosshair(view.aiming, view.sign);
      byId('cross').style.setProperty('--gap', `${6 + view.speed * 2.5}px`);
      minimap(x, z, yaw, view.shooters);
    },
    /** white screen that clears slowly after a flash grenade */
    blind(seconds: number, strength: number): void {
      const now = performance.now();
      if (now < glare.until && strength < glare.strength) return; // a faint one never clears a bright one
      glare = { until: now + seconds * 450, strength }; // the screen holds its peak for 45% of the time
      const el = byId('blind');
      el.style.setProperty('--peak', String(strength));
      el.style.animationDuration = `${seconds}s`;
      flash(el);
    },
    notice(text: string): void {
      byId('notice').textContent = text;
    },
  };
}
export type Hud = ReturnType<typeof createHud>;
