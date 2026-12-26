import type { AgeSet } from '../content/problems';
import { needsParent, type Player } from '../game/progress';
import { RELEASES } from '../storage/releases';

/** What the admin of the review site switched on. An id that is null is off. */
export interface SharingSettings {
  google: string | null;
  meta: string | null;
  counts: boolean;
  errors: boolean;
  /** The pet name and the steps of adults who say yes. */
  path: boolean;
}

/** Other companies. Each one is loaded only after a yes. */
export const COMPANIES = ['google', 'meta'] as const;
export type Company = (typeof COMPANIES)[number];
/**
 * What needs a yes: the other companies, and our own look at how one player plays, under a pet name.
 * `googlePages` was `google` until Google was also told which pages and stories are opened. The new name
 * makes the app ask again, so never use the old one for anything else.
 */
export type Agreed = 'googlePages' | 'meta' | 'path';
/** The question about each company. When a company is told more than before, give its question a new name. */
export const QUESTION = { google: 'googlePages', meta: 'meta' } as const satisfies Record<Company, Agreed>;
/** What a player is told or asked about. `counts` stands for our own totals and fault reports. */
export type Shared = Agreed | 'counts';

export const NOTHING: SharingSettings = { google: null, meta: null, counts: false, errors: false, path: false };
const IDS: Record<Company, RegExp> = { google: /^G-[A-Z0-9]{4,20}$/, meta: /^\d{10,20}$/ };
const KEY = 'choices-sharing';

/** Anything unknown is off. The ids end up in the address of a script, so their form is checked here too. */
export function read(value: unknown): SharingSettings {
  const from = (value ?? {}) as Partial<Record<keyof SharingSettings, unknown>>;
  const id = (company: Company) => {
    const found = from[company];
    return typeof found === 'string' && IDS[company].test(found) ? found : null;
  };
  return { google: id('google'), meta: id('meta'), counts: from.counts === true, errors: from.errors === true, path: from.path === true };
}

/** The settings of the last start, or everything off. */
export function savedSettings(): SharingSettings {
  try {
    return read(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return NOTHING;
  }
}

/** Offline, or when the answer is wrong, this is undefined. The request says nothing about the player. */
export async function fetchSettings(): Promise<SharingSettings | undefined> {
  try {
    const answer = await fetch(`${RELEASES}settings.json`, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-cache' });
    const body = await answer.json();
    if (!answer.ok || body.format !== 1) return undefined;
    const settings = read(body);
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      // Storage can be blocked. The settings then only count for this start.
    }
    return settings;
  } catch {
    return undefined;
  }
}

/** What is on in both. A switch that was turned off works at once, and a new one waits a little. */
export const inBoth = (a: SharingSettings, b: SharingSettings): SharingSettings => ({
  google: b.google && a.google,
  meta: b.meta && a.meta,
  counts: a.counts && b.counts,
  errors: a.errors && b.errors,
  path: a.path && b.path,
});

/** Everything that applies to a player. For the ages under 18 this is always empty. */
export function sharedWith(settings: SharingSettings, age: AgeSet | null): Shared[] {
  if (!age || needsParent(age)) return [];
  return [
    ...(settings.counts || settings.errors ? (['counts'] as const) : []),
    ...(settings.path ? (['path'] as const) : []),
    ...COMPANIES.filter((company) => settings[company]).map((company) => QUESTION[company]),
  ];
}

/** Our own totals and fault reports start only after the player was told about them. */
export const mayCount = (player: Player) => player.asked.includes('counts') && player.counts;
