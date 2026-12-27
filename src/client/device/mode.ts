/** Touch screen, or mouse and keyboard: it decides which controls and screen layout a player gets. */
export type ControlMode = 'touch' | 'desktop';
export type ControlChoice = 'auto' | ControlMode;

export interface DeviceFacts {
  /** the main pointer is a finger, as on a phone or tablet but not a laptop with a touch screen */
  coarsePointer: boolean;
  touchPoints: number;
  /** iPhone and iPad browsers cannot hold the mouse, which the desktop controls need */
  canLockPointer: boolean;
}

export function controlMode(choice: ControlChoice, facts: DeviceFacts): ControlMode {
  if (!facts.canLockPointer) return 'touch';
  if (choice !== 'auto') return choice;
  return facts.coarsePointer && facts.touchPoints > 0 ? 'touch' : 'desktop';
}

export function deviceFacts(): DeviceFacts {
  if (typeof window === 'undefined') return { coarsePointer: false, touchPoints: 0, canLockPointer: true };
  return {
    coarsePointer: matchMedia('(pointer: coarse)').matches,
    touchPoints: navigator.maxTouchPoints,
    canLockPointer: 'requestPointerLock' in Element.prototype,
  };
}
