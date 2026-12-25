import { useLayoutEffect, useRef } from 'react';

const SETTLE_MS = 400;

/**
 * Ignores touches for a moment after a new screen appears, so that the second tap of a double tap
 * doesn't press whatever came up in the same place. Keyboards and screen readers are not held up.
 */
export function useFreshScreen(screen: string) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const { dataset } = ref.current!;
    dataset.fresh = '';
    const timer = setTimeout(() => delete dataset.fresh, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [screen]);
  return ref;
}
