/** The HUD filled with sample values, so it can be arranged before and between fights. */
import { bazooka, GRENADE_IDS } from '../../content/grenades';
import { weapons } from '../../content/weapons';
import type { MapDef, PlayerSnapshot } from '../../core/types';
import type { Assets } from '../scene/assets';
import { hudPicture, inventoryParts } from '../ui/hudPicture';
import { createInventory } from '../ui/inventory';
import { createKillFeed } from '../ui/killFeed';
import { createMinimap } from '../ui/minimap';

const byId = (id: string) => document.getElementById(id)!;

function fill(assets: Assets, map: MapDef): void {
  const gun = weapons.all()[0]!;
  const picture = hudPicture(assets);
  createInventory(inventoryParts(byId), [...weapons.all().map((w) => w.id), bazooka.id], picture).update({
    weapon: gun.id, reloading: false, ammo: gun.magSize, reserve: gun.reserve,
    grenades: Object.fromEntries(GRENADE_IDS.map((id) => [id, 3])), items: [], itemWait: 0, throwWait: 0,
  } as unknown as PlayerSnapshot, GRENADE_IDS[0]!);
  byId('healthBar').style.width = '100%';
  byId('clock').textContent = '12:41';
  byId('myKills').textContent = '3';
  byId('myDeaths').textContent = '1';
  createKillFeed(byId('kills'), (id) => picture(id, 'feed'), 0).add(gun.id, 'You', 'BOT Sam', true);
  const spawn = map.spawns[0]!;
  createMinimap(byId('minimap') as HTMLCanvasElement, map)(spawn.x, spawn.z, 0, []);
}

/**
 * Shows the HUD for arranging and returns how to put it back. In a match the real values stay; otherwise
 * sample ones are drawn.
 */
export function showSampleHud(assets: Assets, map: MapDef, inMatch: boolean, touch: boolean): () => void {
  const hud = byId('hud');
  const layer = byId('touch');
  const hidden = { hud: hud.hidden, layer: layer.hidden };
  hud.hidden = false;
  layer.hidden = !touch;
  if (!inMatch) fill(assets, map);
  return () => {
    hud.hidden = hidden.hud;
    layer.hidden = hidden.layer;
    if (!inMatch) byId('kills').replaceChildren();
  };
}
