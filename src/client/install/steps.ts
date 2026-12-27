/** What a player is told to do to install the game, for each kind of browser. */
import type { InstallPlatform } from './platform';

export const STEPS: Record<Exclude<InstallPlatform, 'installed' | 'desktop'>, string[]> = {
  android: ['Open the browser menu ⋮', 'Choose “Add to Home screen” or “Install app”', 'Open Office Strike from your home screen'],
  'ios-safari': ['Tap Share, the square with an arrow (it may be behind •••)', 'Choose “Add to Home Screen”', 'Keep “Open as Web App” on, then tap Add', 'Open Office Strike from your home screen'],
  'ios-other': ['Tap this browser’s Share button, the square with an arrow', 'Choose “Add to Home Screen”', 'Tap Add, then open Office Strike from your home screen', 'No such choice? Open this page in Safari'],
  'in-app': ['This screen is inside another app, which cannot install games', 'Copy the link', 'Paste it into Safari or Chrome'],
};
