import { controlMode, deviceFacts, type ControlChoice, type ControlMode } from './device/mode';

/** `frameLimit` is in frames per second while playing; 0 is as fast as the screen */
export interface Settings {
  sensitivity: number;
  volume: number;
  quality: 'high' | 'low';
  frameLimit: number;
  /** touch screen or mouse and keyboard; `auto` asks the device */
  controls: ControlChoice;
  touchSensitivity: number;
  /** aim only while the button is held, instead of on and off with a tap */
  aimHold: boolean;
}
/** nothing to react to behind a menu, so it is drawn less often */
export const RESTING_FPS = 30;
const KEY = 'fps.settings';
const phone = controlMode('auto', deviceFacts()) === 'touch';
// a phone starts light: it has no fan and runs on a battery
const DEFAULTS: Settings = {
  sensitivity: 1, volume: 0.7, quality: phone ? 'low' : 'high', frameLimit: phone ? 60 : 0,
  controls: 'auto', touchSensitivity: 1, aimHold: false,
};

function load(): Settings {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) };
  } catch {
    return { ...DEFAULTS };
  }
}

export const settings = load();
export const saveSettings = (): void => localStorage.setItem(KEY, JSON.stringify(settings));
export const deviceMode = (): ControlMode => controlMode(settings.controls, deviceFacts());
