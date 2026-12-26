import { COMPANIES, type Company } from './settings';

/** The scripts of other companies. Nothing of them is requested before a player says yes. */

type Call = ((...args: unknown[]) => void) & Record<string, unknown>;
const page = globalThis as unknown as { dataLayer?: unknown[]; gtag?: Call; fbq?: Call; _fbq?: Call } & Record<string, unknown>;
const loaded = new Map<Company, string>();

const HALF_A_YEAR = 180 * 86_400;

function addScript(src: string) {
  const script = document.createElement('script');
  script.async = true;
  script.src = src;
  document.head.append(script);
}

const load: Record<Company, (id: string) => void> = {
  google(id) {
    page.dataLayer ??= [];
    // Google's script reads the `arguments` object itself, not an array.
    page.gtag = function () {
      page.dataLayer!.push(arguments);
    } as unknown as Call;
    page.gtag('consent', 'default', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
    // For the whole tag, before `config`: Google's script ignores settings that only `config` has.
    page.gtag('set', {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      // Its own cookies, for this address only, so that visits are not joined with other sites of webio.in.
      cookie_domain: 'none',
      cookie_prefix: 'choices',
      cookie_expires: HALF_A_YEAR,
      page_referrer: '',
      // `tellPage` does this, with the name of the page.
      send_page_view: false,
    });
    page.gtag('js', new Date());
    page.gtag('config', id, { send_page_view: false });
    addScript(`https://www.googletagmanager.com/gtag/js?id=${id}`);
  },
  meta(id) {
    const queue: unknown[] = [];
    const fbq = function (...args: unknown[]) {
      const { callMethod } = fbq;
      if (typeof callMethod === 'function') callMethod.apply(fbq, args);
      else queue.push(args);
    } as Call;
    Object.assign(fbq, { push: fbq, loaded: true, version: '2.0', queue, disablePushState: true });
    page.fbq = page._fbq = fbq;
    // Without this, Meta also reads the buttons that are pressed.
    fbq('set', 'autoConfig', false, id);
    fbq('init', id);
    fbq('track', 'PageView');
    addScript('https://connect.facebook.net/en_US/fbevents.js');
  },
};

const COOKIES: Record<Company, RegExp> = { google: /^choices_ga/, meta: /^_fb[pc]$/ };

function forget(names: RegExp) {
  const parents = location.hostname.split('.').map((_, i, parts) => parts.slice(i).join('.'));
  for (const cookie of document.cookie.split('; ')) {
    const [name] = cookie.split('=');
    if (!names.test(name)) continue;
    for (const domain of ['', ...parents.map((p) => `; domain=${p}`)]) document.cookie = `${name}=; path=/; max-age=0${domain}`;
  }
}

/**
 * Until 26 December 2026 Google's cookies got its standard names, on all of webio.in, and stayed after a no.
 * `_ga` goes only together with the one that is surely ours: other sites of webio.in may have their own.
 */
function forgetOldCookies() {
  if (/(^|; )_ga_SJQZPG4ME3=/.test(document.cookie)) forget(/^_ga(_SJQZPG4ME3)?$/);
}

const stop: Record<Company, (id: string) => void> = {
  google(id) {
    page[`ga-disable-${id}`] = true;
    forget(COOKIES.google);
  },
  meta() {
    page.fbq?.('consent', 'revoke');
    forget(COOKIES.meta);
  },
};

/**
 * Loads what is wanted and stops the rest. Returns true when a script has to go: it is silent then,
 * and only a reload takes it out of the page.
 */
export function sync(wanted: Record<Company, string | null>): boolean {
  forgetOldCookies();
  let left = false;
  for (const company of COMPANIES) {
    const id = wanted[company];
    const running = loaded.get(company);
    if (id && !running) {
      loaded.set(company, id);
      load[company](id);
    } else if (!id && running) {
      loaded.delete(company);
      stop[company](running);
      left = true;
    } else if (!id) {
      // Also after a yes that no longer counts, because the question has changed since.
      forget(COOKIES[company]);
    }
  }
  return left;
}

/**
 * The page that is open, under an address and an English name of its own, so that all languages are counted
 * together. Everything that Google notes after this belongs to this page.
 */
export function tellPage(open: { path: string; title: string }) {
  if (!loaded.has('google')) return;
  page.gtag?.('set', { page_location: `${location.origin}/${open.path}`, page_title: open.title });
  page.gtag?.('event', 'page_view');
}

/** A step in the story that is open. Never what was chosen, which ending came, or the pet name. */
export function tellStep(event: string) {
  if (loaded.has('google')) page.gtag?.('event', event);
}

/** Only that a main button was pressed, never what was written or sent with it. */
export function tellButton(button: 'install_app' | 'share_path' | 'send_feedback') {
  if (loaded.has('google')) page.gtag?.('event', button);
}
