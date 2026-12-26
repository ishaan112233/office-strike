/**
 * How large a texture may be, per model in public/assets/models. `max` is a side in pixels.
 * `perMetre` also shrinks parts that carry more detail than that, but never below `min`.
 * After adding or changing a model, see "Keeping assets small" in the README.
 */
export interface Budget { max: number; perMetre?: number; min?: number }

export const DEFAULT_BUDGET: Budget = { max: 1024 };

export const TEXTURE_BUDGETS: Record<string, Budget> = {
  // thrown grenades are 20 cm long and never held up to the eye
  frag: { max: 256 },
  flash: { max: 256 },
  // a machine 8 m long whose knobs and bolts had far more detail than any wall
  excavator: { max: 1024, perMetre: 300, min: 256 },
};
