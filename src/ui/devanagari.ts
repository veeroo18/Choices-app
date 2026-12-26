import { useEffect } from 'react';
import type { Language } from '../content/languages';
import font from './fonts/anek-devanagari.woff2?url';

/** The same name as in vite.config.ts, where the service worker is told to answer from it. */
const CACHE = 'devanagari';

/**
 * Keeps the letters for Marathi and Hindi on the device, so that they are there offline too. The page
 * can ask for them before the service worker runs, so this doesn't wait for it.
 */
export function useDevanagari(language: Language | undefined) {
  const needed = language !== undefined && language !== 'en';
  useEffect(() => {
    if (needed && 'caches' in window) void keep().catch(() => {});
  }, [needed]);
}

async function keep() {
  const cache = await caches.open(CACHE);
  const wanted = new URL(font, document.baseURI).href;
  if (await cache.match(wanted)) return;
  await cache.add(wanted);
  // One of an older version of the app.
  for (const { url } of await cache.keys()) if (url !== wanted) await cache.delete(url);
}
