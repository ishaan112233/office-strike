import type { MatchEvent, PlayerSnapshot, Snapshot } from '../core/types';

const byId = (id: string) => document.getElementById(id)!;

export function createHud() {
  const names = new Map<string, string>();
  byId('hud').hidden = false;

  return {
    update(snap: Snapshot, me: PlayerSnapshot): void {
      for (const p of snap.players) names.set(p.id, p.name);
      byId('health').textContent = me.alive ? `Health ${me.health}` : 'You died. Respawning...';
      byId('ammo').textContent = me.ammo ? `Ammo ${me.ammo}` : 'Reloading...';
      const left = Math.ceil(snap.remainingSec);
      byId('clock').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
      byId('score').textContent = [...snap.players]
        .sort((a, b) => b.kills - a.kills)
        .slice(0, 5)
        .map((p) => `${p.name}  ${p.kills}/${p.deaths}`)
        .join('\n');
    },
    events(events: MatchEvent[]): void {
      for (const e of events) {
        if (e.type === 'matchEnd') byId('notice').textContent = 'Match over';
        if (e.type !== 'kill') continue;
        const line = document.createElement('div');
        line.textContent = `${names.get(e.killer) ?? '?'} killed ${names.get(e.victim) ?? '?'}`;
        byId('kills').prepend(line);
        setTimeout(() => line.remove(), 5000);
      }
    },
    notice(text: string): void {
      byId('notice').textContent = text;
    },
  };
}
