import { useSyncExternalStore } from 'react';

/** `public/shared/mode.js` keeps the choice and puts the mode on the page. This talks to it. */
export const MODES = ['system', 'light', 'dark'] as const;
export type Mode = (typeof MODES)[number];

export const chooseMode = (mode: Mode) => dispatchEvent(new CustomEvent('choosemode', { detail: mode }));

const subscribe = (onChange: () => void) => {
  addEventListener('modechange', onChange);
  return () => removeEventListener('modechange', onChange);
};
const { dataset } = document.documentElement;

/** What was chosen, and what that shows now. */
export const useModeChoice = () => useSyncExternalStore(subscribe, () => (dataset.modeChoice ?? 'system') as Mode);
export const useShownMode = () => useSyncExternalStore(subscribe, () => dataset.mode);
