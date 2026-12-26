/** AK style: rock the magazine out, seat a fresh one, then reach across and pull the charging handle. */
import type { HandKey, ReloadClip } from './types';

/** the left hand cupped under the foot of the magazine, so the magazine itself stays in sight */
const onMagazine = (at: number): HandKey =>
  ({ at, on: 'magazine', wrist: [-0.045, -0.125, 0.055], fingers: [0.55, 0.3, -0.8], palm: [0.55, 0.85, 0.1], curl: 0.8 });
/** the left hand reaching across to hook the charging handle on the right */
const onHandle = (at: number): HandKey =>
  ({ at, on: 'handle', wrist: [-0.075, -0.05, 0.09], fingers: [0.75, 0.3, -0.6], palm: [0.9, -0.1, -0.4], curl: 1.0 });
/** the right hand higher on the grip than at rest: this close it is seen whole */
const onGrip = (at: number): HandKey => ({ at, wrist: [0.036, -0.012, 0.09] });

export const rifle: ReloadClip = {
  gun: [
    { at: 0 },
    { at: 0.14, move: [-0.065, 0.05, -0.08], turn: [0.24, 0.72, -0.42] },
    { at: 0.66, move: [-0.065, 0.05, -0.08], turn: [0.24, 0.72, -0.42] },
    { at: 0.7, move: [-0.065, 0.065, -0.08], turn: [0.29, 0.72, -0.38] }, // the jolt of the magazine going home
    { at: 0.79, move: [-0.065, 0.025, -0.07], turn: [0.12, 0.7, 0.55] },
    { at: 0.9, move: [-0.065, 0.025, -0.07], turn: [0.12, 0.7, 0.55] },
    { at: 1 },
  ],
  parts: [
    {
      name: 'magazine', nodes: /^Magazine_lowT$/, pivot: [0, 0.08, -0.04],
      keys: [
        { at: 0 }, { at: 0.2 },
        { at: 0.29, turn: [0.45, 0, 0] },
        { at: 0.42, move: [-0.08, -0.36, 0.06], turn: [0.6, 0, 0.3] },
        { at: 0.5, move: [-0.08, -0.36, 0.06], turn: [0.45, 0, 0.1] },
        { at: 0.62, move: [0, -0.035, -0.012], turn: [0.45, 0, 0] },
        { at: 0.69 }, { at: 1 },
      ],
    },
    {
      name: 'handle', nodes: /^Shutter_lowT$/,
      keys: [{ at: 0 }, { at: 0.8 }, { at: 0.85, move: [0, 0, 0.085] }, { at: 0.875, move: [0, 0, 0.085] }, { at: 0.9 }, { at: 1 }],
    },
  ],
  left: [
    { at: 0 }, { at: 0.05 },
    onMagazine(0.19), onMagazine(0.29), onMagazine(0.42), onMagazine(0.5), onMagazine(0.62), onMagazine(0.69),
    onHandle(0.8), onHandle(0.85), onHandle(0.875), onHandle(0.9),
    { at: 0.98 }, { at: 1 },
  ],
  right: [{ at: 0 }, onGrip(0.14), onGrip(0.9), { at: 1 }],
  sounds: [
    { at: 0.25, play: 'rifle-mag-out' }, { at: 0.65, play: 'rifle-mag-in' },
    { at: 0.815, play: 'rifle-handle-back' }, { at: 0.87, play: 'rifle-handle-forward' },
  ],
};
