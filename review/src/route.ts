import { useEffect, useRef, useState } from 'react';

/** The address after the #, such as `stories?age=8-12`. Empty at the first visit. */
const read = () => decodeURIComponent(location.hash.slice(1));
/** The address that the pages show. The browser is ahead of it for a moment after a tap on Back. */
let shown = location.hash;

export const pathOf = (route: string) => route.split('?')[0];

export function useRoute() {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onHash = () => {
      // A filter changes the address too, but it stays the same page.
      if (pathOf(location.hash) !== pathOf(shown)) scrollTo(0, 0);
      shown = location.hash;
      setRoute(read());
    };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);
  return route;
}

/** Changes the address without a new step for Back. */
export function replaceRoute(address: string) {
  history.replaceState(null, '', address);
  dispatchEvent(new Event('hashchange'));
}

/** Something that opens over the page. Back on the phone closes it, as its own button does. */
export function useSheet() {
  const [open, setOpen] = useState(false);
  const now = useRef<'closed' | 'open' | 'closing'>('closed');
  useEffect(() => {
    const onBack = () => {
      if (now.current === 'closed') return;
      now.current = 'closed';
      setOpen(false);
      // What was chosen in the sheet stays chosen.
      history.replaceState(null, '', shown || location.pathname);
    };
    addEventListener('popstate', onBack);
    return () => removeEventListener('popstate', onBack);
  }, []);
  return {
    open,
    show() {
      history.pushState(null, '');
      now.current = 'open';
      setOpen(true);
    },
    hide() {
      if (now.current !== 'open') return;
      now.current = 'closing';
      history.back();
    },
    /** Closes it and goes on to another page, so that Back leads to the page under the sheet. */
    leave(address: string) {
      now.current = 'closed';
      setOpen(false);
      location.replace(address);
    },
  };
}
export type SheetControl = ReturnType<typeof useSheet>;
