/** `frameLimit` is in frames per second while playing; 0 is as fast as the screen */
export interface Settings { sensitivity: number; volume: number; quality: 'high' | 'low'; frameLimit: number }
/** nothing to react to behind a menu, so it is drawn less often */
export const RESTING_FPS = 30;
const KEY = 'fps.settings';
const DEFAULTS: Settings = { sensitivity: 1, volume: 0.7, quality: 'high', frameLimit: 0 };

function load(): Settings {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) };
  } catch {
    return { ...DEFAULTS };
  }
}

export const settings = load();
export const saveSettings = (): void => localStorage.setItem(KEY, JSON.stringify(settings));
