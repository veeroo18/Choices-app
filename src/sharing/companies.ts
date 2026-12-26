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
    // For the whole tag, before `config`: Google's script ignores the cookie settings when only `config` has them.
    // Its own cookies, for this address only, so that visits are not joined with other sites of webio.in.
    page.gtag('set', { cookie_domain: 'none', cookie_prefix: 'choices', cookie_expires: HALF_A_YEAR });
    page.gtag('js', new Date());
    page.gtag('config', id, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: location.origin + location.pathname,
      page_referrer: '',
      page_title: document.title,
    });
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
    forget(/^choices_ga/);
  },
  meta() {
    page.fbq?.('consent', 'revoke');
    forget(/^_fb[pc]$/);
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
    }
  }
  return left;
}

/** Only that a story was started or finished, not which one: that could say something about the player. */
export function tellGoogle(event: 'story_start' | 'story_end') {
  if (loaded.has('google')) page.gtag?.('event', event);
}
