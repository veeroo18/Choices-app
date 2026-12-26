import { openDB, type DBSchema } from 'idb';
import { isPlayable } from '../content/playable';
import type { Language, Translated } from '../content/languages';
import type { AgeSet, Problem } from '../content/problems';
import type { Translations } from '../content/translations';

/** Signed-off stories from the review site. */
export interface Release {
  number: number;
  stories: Problem[];
  /** Ids of stories that were taken out after a release. */
  withdrawn: string[];
  /** Each one is checked when it is shown, so a broken one only sends its own story back to English. */
  translations?: Translations;
}

/** The stories of one age set, or their texts in one language. */
interface Part {
  sha256: string;
  stories?: Problem[];
  translations?: Translations;
}

/** What the player has needed so far, by the names of the review site: `8-12` and `8-12-mr`. */
interface Parts {
  number: number;
  withdrawn: string[];
  parts: Record<string, Part>;
}

interface Schema extends DBSchema {
  releases: { key: string; value: Release | Parts };
}

export const RELEASES = import.meta.env.VITE_RELEASES ?? 'https://review.webio.in/release/';
/** A whole release, from an app or a review site of before there were parts. */
const WHOLE = 'latest';
const PARTS = 'parts';

/** A database of its own, so that trouble with stories can never touch the player's progress. */
async function withStore<T>(work: (db: Awaited<ReturnType<typeof open>>) => Promise<T>): Promise<T> {
  const db = await open();
  try {
    return await work(db);
  } finally {
    db.close();
  }
}
const open = () => openDB<Schema>('smart-choices-stories', 1, { upgrade: (db) => void db.createObjectStore('releases') });

const saved = () =>
  withStore(async (db) => ({
    whole: (await db.get('releases', WHOLE)) as Release | undefined,
    parts: (await db.get('releases', PARTS)) as Parts | undefined,
  })).catch(() => ({ whole: undefined, parts: undefined }));

const asRelease = ({ number, withdrawn }: Omit<Parts, 'parts'>, parts: Part[]): Release => {
  const translations: Translations = {};
  for (const part of parts) {
    for (const [language, texts] of Object.entries(part.translations ?? {}) as [Translated, object][]) {
      translations[language] = { ...translations[language], ...texts };
    }
  }
  return { number, withdrawn, stories: parts.flatMap((p) => p.stories ?? []), translations };
};

/** What is stored on this device, the oldest first. It is empty when there is nothing or it can't be read. */
export async function savedReleases(): Promise<Release[]> {
  const { whole, parts } = await saved();
  return [...(whole ? [whole] : []), ...(parts ? [asRelease(parts, Object.values(parts.parts))] : [])].sort((a, b) => a.number - b.number);
}

/**
 * Stores what is new for one age set and language, and nothing for the others. Offline, or when
 * anything about it is wrong, nothing changes. The requests carry nothing about the player.
 *
 * Returns the stories and texts that this device had none of before. A newer version of something
 * it had is only stored, and shown at the next start.
 */
export async function fetchRelease(age: AgeSet, language: Language, from = RELEASES): Promise<Release | undefined> {
  try {
    const latest = JSON.parse(await download(from + 'latest.json'));
    const { whole, parts: had } = await saved();
    if (latest.format !== 1 || !(latest.number > 0) || latest.number < Math.max(whole?.number ?? 0, had?.number ?? 0)) return undefined;
    if (!latest.parts) return await fetchWhole(latest, from, whole, had);
    if (!Array.isArray(latest.withdrawn)) return undefined;

    const names = [age, `${age}-${language}`].filter((name) => Object.hasOwn(latest.parts, name) && latest.parts[name].sha256 !== had?.parts[name]?.sha256);
    if (!names.length && latest.number === had?.number) return undefined;
    const loaded = await Promise.all(names.map((name) => fetchPart(latest.parts[name], from)));
    const news: Parts = {
      number: latest.number,
      withdrawn: latest.withdrawn,
      parts: Object.fromEntries(names.map((name, i) => [name, loaded[i]])),
    };
    await withStore(async (db) => {
      // Read again, because another age set or language can have arrived meanwhile.
      const change = db.transaction('releases', 'readwrite');
      const now = (await change.store.get(PARTS)) as Parts | undefined;
      if (!now || now.number <= news.number) await change.store.put({ ...news, parts: { ...now?.parts, ...news.parts } }, PARTS);
      await change.done;
    });
    const unseen = names.filter((name) => !whole && !had?.parts[name]);
    return unseen.length ? asRelease(news, unseen.map((name) => news.parts[name])) : undefined;
  } catch {
    return undefined;
  }
}

interface File {
  file: string;
  sha256: string;
}

async function fetchPart(file: File, from: string): Promise<Part> {
  const { format, stories, translations } = JSON.parse(await checked(file, from));
  if (format !== 1) throw new Error('Unknown format');
  return {
    sha256: file.sha256,
    ...(Array.isArray(stories) && { stories: stories.filter(isPlayable) }),
    ...(translations && typeof translations === 'object' && { translations }),
  };
}

/** Everything at once, from a review site that has no parts. */
async function fetchWhole(latest: File & { number: number }, from: string, whole?: Release, had?: Parts): Promise<Release | undefined> {
  if (latest.number === whole?.number) return undefined;
  const { format, number, stories, withdrawn, translations } = JSON.parse(await checked(latest, from));
  if (format !== 1 || number !== latest.number || !Array.isArray(stories) || !Array.isArray(withdrawn)) return undefined;
  const release: Release = { number, stories: stories.filter(isPlayable), withdrawn };
  if (translations && typeof translations === 'object') release.translations = translations;
  await withStore((db) => db.put('releases', release, WHOLE));
  return whole || had ? undefined : release;
}

/** The text of a file, when it is the one that was announced. */
async function checked({ file, sha256 }: File, from: string): Promise<string> {
  if (!/^[\w-]+\.json$/.test(file)) throw new Error('Not a release');
  const body = await download(from + file);
  if ((await hashOf(body)) !== sha256) throw new Error('Damaged');
  return body;
}

async function download(url: string): Promise<string> {
  const response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-cache' });
  if (!response.ok) throw new Error(`${response.status} for ${url}`);
  return response.text();
}

async function hashOf(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
