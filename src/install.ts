import { useSyncExternalStore } from 'react';
import { tellButton } from './sharing/companies';

/** Chrome, Edge and Samsung Internet hand over their own install question, to be asked once. TypeScript doesn't know it. */
interface InstallPrompt extends Event {
  prompt(): Promise<unknown>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * How this browser can put the app on the home screen: with a question of its own, or only from its menus.
 * `installed` is for the visit in which it happened. `none` also covers the app that is already open from its icon.
 */
export type Install = 'ask' | 'iphone' | 'menu' | 'installed' | 'none';

const DECLINED = 'choices-install-declined';

const readDeclined = () => {
  try {
    return localStorage.getItem(DECLINED) === 'yes';
  } catch {
    return false;
  }
};

let question: InstallPrompt | null = null;
let installed = false;
let declined = readDeclined();
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

// This runs before the first page is drawn, because the browser offers its question only once.
window.addEventListener('beforeinstallprompt', (event) => {
  // Keeps the browser from showing a banner of its own.
  event.preventDefault();
  question = event as InstallPrompt;
  changed();
});
window.addEventListener('appinstalled', () => {
  question = null;
  installed = true;
  changed();
});

function current(): Install {
  if (installed) return 'installed';
  if (matchMedia('(display-mode: standalone)').matches || 'standalone' in navigator && navigator.standalone) return 'none';
  if (question) return 'ask';
  // An iPad says that it is a Mac, but no Mac has a touch screen.
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) return 'iphone';
  return navigator.maxTouchPoints > 0 ? 'menu' : 'none';
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useInstall = () => useSyncExternalStore(subscribe, current);
export const useInstallDeclined = () => useSyncExternalStore(subscribe, () => declined);

/** The offer on the week page doesn't come back after a no. The settings keep it. */
export function declineInstall() {
  declined = true;
  try {
    localStorage.setItem(DECLINED, 'yes');
  } catch {
    // It stays away until the app is closed.
  }
  changed();
}

export async function askInstall() {
  const asked = question;
  if (!asked) return;
  question = null;
  tellButton('install_app');
  await asked.prompt();
  const { outcome } = await asked.userChoice;
  if (outcome === 'dismissed') declineInstall();
  else changed();
}
