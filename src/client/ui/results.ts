/** Full screen table at the end of a match, with a 3D trophy before the top three names. */
import { kdRatio } from '../../core/ranking';
import type { PlayerSnapshot } from '../../core/types';
import { trophyImages } from './trophy';

const byId = (id: string) => document.getElementById(id)!;
const MEDALS = ['gold', 'silver', 'bronze'];

export function createResults() {
  const panel = byId('results');
  panel.hidden = true;
  return {
    show(ranked: (PlayerSnapshot & { place: number })[], myId: string): void {
      if (!panel.hidden) return;
      panel.hidden = false;
      const trophies = trophyImages();
      const winners = ranked.filter((p) => p.place === 1).map((p) => p.name);
      byId('winner').textContent = winners.length > 1 ? `Draw: ${winners.join(', ')}` : `${winners[0] ?? ''} wins!`;
      byId('resultRows').replaceChildren(
        ...ranked.map((p) => {
          const row = document.createElement('tr');
          const medal = MEDALS[p.place - 1];
          if (medal) row.classList.add(medal);
          if (p.id === myId) row.classList.add('me');
          row.insertCell().textContent = String(p.place);
          const name = row.insertCell();
          name.textContent = p.name; // player names only ever go in as text
          const image = trophies[p.place - 1];
          if (image) name.prepend(Object.assign(document.createElement('img'), { src: image, alt: `${medal} trophy` }));
          for (const value of [p.kills, p.deaths, kdRatio(p).toFixed(2)]) row.insertCell().textContent = String(value);
          return row;
        }),
      );
    },
  };
}
