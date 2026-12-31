/** What bots know about each grenade. One that is not listed is thrown at the usual range and not run from. */
export const THROW_RANGE: Record<string, [near: number, far: number]> = {
  frag: [14, 30], // far enough not to be caught in the blast
  flash: [18, 32],
};
export const USUAL_RANGE: [number, number] = [14, 30];
/** never thrown: a bot's one rocket would be aimed like a lob */
export const NEVER_THROWN = new Set(['bazooka']);
/** run from these */
export const DEADLY = new Set(['frag']);
