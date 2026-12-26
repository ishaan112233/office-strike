/** Who is winning: most kills per death; between equals, more kills, then fewer deaths. */
export interface Tally { kills: number; deaths: number }

/** kills divided by deaths, where never having died counts as one death */
export const kdRatio = ({ kills, deaths }: Tally): number => kills / Math.max(1, deaths);

export function rank<T extends Tally>(players: T[]): (T & { place: number })[] {
  const order = (a: Tally, b: Tally) => kdRatio(b) - kdRatio(a) || b.kills - a.kills || a.deaths - b.deaths;
  const sorted = [...players].sort(order);
  return sorted.map((p) => ({ ...p, place: sorted.findIndex((q) => order(q, p) === 0) + 1 }));
}
