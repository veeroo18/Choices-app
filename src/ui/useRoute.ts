import { useEffect, useState } from 'react';

export const TABS = ['week', 'subjects', 'growth', 'settings'] as const;
export type Tab = (typeof TABS)[number];
export type Route = Tab | 'story';

const read = (): Route => {
  const name = location.hash.slice(1);
  return name === 'story' || TABS.includes(name as Tab) ? (name as Route) : 'week';
};

/** The page is kept in the address, so the phone's back button leaves a story and not the app. */
export function useRoute() {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => setRoute(read());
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
