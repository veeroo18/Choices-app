import { openDB, type DBSchema } from 'idb';
import { isPlayable } from '../content/playable';
import type { Problem } from '../content/problems';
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

interface Schema extends DBSchema {
  releases: { key: string; value: Release };
}

export const RELEASES = import.meta.env.VITE_RELEASES ?? 'https://review.webio.in/release/';
const KEY = 'latest';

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

/** The release stored on this device, or undefined when there is none or it can't be read. */
export const savedRelease = (): Promise<Release | undefined> =>
  withStore((db) => db.get('releases', KEY)).catch(() => undefined);

/**
 * Stores a release that is newer than the current one. Offline, or when anything about it is
 * wrong, nothing changes. The requests carry nothing about the player.
 */
export async function fetchRelease(current?: Release, from = RELEASES): Promise<Release | undefined> {
  try {
    const latest = JSON.parse(await download(from + 'latest.json'));
    if (latest.format !== 1 || !(latest.number > (current?.number ?? 0))) return undefined;
    if (!/^[\w-]+\.json$/.test(latest.file)) return undefined;
    const body = await download(from + latest.file);
    if ((await sha256(body)) !== latest.sha256) return undefined;
    const { format, number, stories, withdrawn, translations } = JSON.parse(body);
    if (format !== 1 || number !== latest.number || !Array.isArray(stories) || !Array.isArray(withdrawn)) return undefined;
    const release: Release = { number, stories: stories.filter(isPlayable), withdrawn };
    if (translations && typeof translations === 'object') release.translations = translations;
    await withStore((db) => db.put('releases', release, KEY));
    return release;
  } catch {
    return undefined;
  }
}

async function download(url: string): Promise<string> {
  const response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-cache' });
  if (!response.ok) throw new Error(`${response.status} for ${url}`);
  return response.text();
}

async function sha256(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
