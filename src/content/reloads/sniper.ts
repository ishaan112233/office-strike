/** Bolt action with a scope on top: open the bolt, push rounds in one at a time, close the bolt. */
import type { HandKey, MoveKey, ReloadClip, Triple } from './types';

const OPEN: Triple = [0, 0, 1.15]; // the handle swung up
const BACK: Triple = [0, 0, 0.095];

/** the right hand on the bolt handle: low while the bolt is shut, high once it is swung up */
const onBolt = (at: number, open: boolean): HandKey => ({
  at, on: 'bolt', wrist: open ? [0.085, 0.005, 0.07] : [0.09, -0.045, 0.07],
  fingers: [-0.8, open ? 0.1 : 0.25, -0.65], palm: [-0.4, -1, 0.2], curl: 0.75,
});
/** the right hand pinching a round from above */
const onRound = (at: number): HandKey =>
  ({ at, on: 'round', wrist: [0.098, 0.048, 0.082], fingers: [-0.78, -0.25, -0.58], palm: [-0.35, -1, 0.15], curl: 0.4 });

/** one round: up from the pouch, over the open action, pushed down into it */
const feed = (from: number, over: number, into: number): MoveKey[] => [
  { at: from, move: [0.09, -0.26, 0.12] },
  { at: over, move: [0.022, 0.036, 0] }, // just clear of the receiver, so it is seen going in
  { at: into, move: [0, -0.02, 0], hidden: true },
];

export const sniper: ReloadClip = {
  // across the view and rolled a little, so the open action and the bolt handle are in sight
  gun: [{ at: 0 }, { at: 0.11, move: [-0.09, 0.012, -0.1], turn: [0.1, 0.75, 0.4] }, { at: 0.88, move: [-0.09, 0.012, -0.1], turn: [0.1, 0.75, 0.4] }, { at: 1 }],
  parts: [
    {
      name: 'bolt', nodes: /_bolt_[ab]$/, pivot: [-0.015, 0.007, 0],
      keys: [
        { at: 0 }, { at: 0.11 },
        { at: 0.17, turn: OPEN },
        { at: 0.25, turn: OPEN, move: BACK },
        { at: 0.79, turn: OPEN, move: BACK },
        { at: 0.85, turn: OPEN },
        { at: 0.9 }, { at: 1 },
      ],
    },
    {
      name: 'round', nodes: /_bullet_54mm$/, seat: [-0.007, 0.104, -0.055], loose: true,
      keys: [
        { at: 0, hidden: true }, { at: 0.27, move: [0.09, -0.26, 0.12], hidden: true },
        ...feed(0.31, 0.39, 0.45), ...feed(0.49, 0.56, 0.6), ...feed(0.63, 0.69, 0.73),
        { at: 1 },
      ],
    },
  ],
  left: [{ at: 0 }, { at: 1 }],
  right: [
    { at: 0 }, onBolt(0.1, false), onBolt(0.17, true), onBolt(0.25, true),
    onRound(0.32), onRound(0.39), onRound(0.45), onRound(0.49), onRound(0.56), onRound(0.6), onRound(0.63), onRound(0.69), onRound(0.73),
    onBolt(0.79, true), onBolt(0.85, true), onBolt(0.9, false),
    { at: 0.98 }, { at: 1 },
  ],
  sounds: [
    { at: 0.12, play: 'sniper-bolt-up' }, { at: 0.2, play: 'sniper-bolt-back' },
    { at: 0.39, play: 'sniper-round-1' }, { at: 0.555, play: 'sniper-round-2' }, { at: 0.7, play: 'sniper-round-3' },
    { at: 0.79, play: 'sniper-bolt-forward' }, { at: 0.87, play: 'sniper-bolt-down' },
  ],
};
