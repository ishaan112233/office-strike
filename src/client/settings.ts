export interface Settings { sensitivity: number; volume: number; quality: 'high' | 'low' }
const KEY = 'fps.settings';
const DEFAULTS: Settings = { sensitivity: 1, volume: 0.7, quality: 'high' };

function load(): Settings {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) };
  } catch {
    return { ...DEFAULTS };
  }
}

export const settings = load();
export const saveSettings = (): void => localStorage.setItem(KEY, JSON.stringify(settings));
