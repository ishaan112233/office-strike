import type { ThrowableDef } from '../../core/throwables';

export const brick: ThrowableDef = {
  id: 'brick', name: 'Brick', damage: 80, throwSpeed: 23.8, start: 1,
  sound: 'thud', size: 0.4, block: { size: [0.4, 0.14, 0.2], color: 0xa8452f },
};
