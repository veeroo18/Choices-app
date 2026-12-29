import { useEffect, useState } from 'react';
import { change } from './change';

/** In the order of the buttons at the bottom, with the stories in the middle. */
export const TABS = ['growth', 'week', 'settings'] as const;
export type Tab = (typeof TABS)[number];
/** A story, and the talk for two, fill the whole screen. */
const FULL = ['story', 'talk'] as const;
export type Route = Tab | (typeof FULL)[number];

const read = (): Route => {
  const name = location.hash.slice(1);
  return [...TABS, ...FULL].find((route) => route === name) ?? 'week';
};

/** The page is kept in the address, so the phone's back button leaves a story and not the app. */
export function useRoute() {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => change(() => setRoute(read()));
    addEventListener('hashchange', onChange);
    return () => removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

/** With `replace`, the phone's back button does not return to the page that is left. */
export const go = (route: Route, replace = false) => {
  if (replace) location.replace(`#${route}`);
  else location.hash = route;
};
