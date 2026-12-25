/** Who is winning: most kills, and between equals, fewer deaths. */
export interface Tally { kills: number; deaths: number }

export function rank<T extends Tally>(players: T[]): (T & { place: number })[] {
  const order = (a: Tally, b: Tally) => b.kills - a.kills || a.deaths - b.deaths;
  const sorted = [...players].sort(order);
  return sorted.map((p) => ({ ...p, place: sorted.findIndex((q) => order(q, p) === 0) + 1 }));
}
