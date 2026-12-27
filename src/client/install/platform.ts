/** Which browser this is, for the words of the install popup. Layout never depends on the browser's name. */
export type InstallPlatform = 'installed' | 'desktop' | 'in-app' | 'ios-safari' | 'ios-other' | 'android';

export interface BrowserFacts {
  userAgent: string;
  touchPoints: number;
  /** already opened from the home screen */
  standalone: boolean;
}

/** browsers inside other apps, which cannot install anything */
const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|Line\/|Slack|Twitter|LinkedInApp|Snapchat|MicroMessenger|GSA\/|; wv\)/;
const IOS_OTHER = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\//;

export function installPlatform({ userAgent, touchPoints, standalone }: BrowserFacts): InstallPlatform {
  if (standalone) return 'installed';
  // an iPad calls itself a Mac, and only its touch screen gives it away
  const ios = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1);
  const android = /Android/.test(userAgent);
  if (!ios && !android) return 'desktop';
  if (IN_APP.test(userAgent)) return 'in-app';
  if (android) return 'android';
  return IOS_OTHER.test(userAgent) ? 'ios-other' : 'ios-safari';
}

export function browserFacts(): BrowserFacts {
  const home = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;
  return {
    userAgent: navigator.userAgent,
    touchPoints: navigator.maxTouchPoints,
    standalone: home || (navigator as { standalone?: boolean }).standalone === true,
  };
}
