import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Language } from '../content/languages';
import { isPlayable } from '../content/playable';
import { PROBLEMS, type AgeSet } from '../content/problems';
import { applyRelease, storiesOf, storyById } from '../content/subjects';
import { NEW_PROGRESS, reduce, storiesOfWeek } from '../game/progress';
import { fetchRelease, savedReleases } from './releases';

const changed = { ...PROBLEMS[0], title: 'A better title' };
const added = { ...PROBLEMS[0], id: 'a-new-story' };

const texts = { mr: { [changed.id]: { of: 1, version: 1 } } };
const hash = (body: string) => createHash('sha256').update(body).digest('hex');
const age = changed.ageSet;
let asked: string[] = [];

/** Serves files like the review site, and writes down what was asked for. */
function serve(files: Record<string, string>) {
  asked = [];
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url.replace('https://site/', ''));
    return new Response(files[url], { status: files[url] ? 200 : 404 });
  });
}

/** A release in parts. The site also names the whole file, for older apps. */
function site(number: number, parts: Record<string, object>, latest: object = {}) {
  const files: Record<string, string> = {};
  const list: Record<string, { file: string; sha256: string }> = {};
  for (const [name, part] of Object.entries(parts)) {
    const body = JSON.stringify({ format: 1, ...part });
    list[name] = { file: `release-${number}-${name}-abc.json`, sha256: hash(body) };
    files[`https://site/${list[name].file}`] = body;
  }
  files['https://site/latest.json'] = JSON.stringify({
    format: 1, number, at: '', file: `release-${number}-abc.json`, sha256: '', withdrawn: [], parts: list, ...latest,
  });
  serve(files);
}

/** A review site of before there were parts. */
function wholeSite(number: number, latest: object = {}, release: object = {}) {
  const body = JSON.stringify({ format: 1, number, at: '', stories: [changed, added], withdrawn: [], audio: {}, ...release });
  const file = `release-${number}-abc.json`;
  serve({
    'https://site/latest.json': JSON.stringify({ format: 1, number, at: '', file, sha256: hash(body), ...latest }),
    [`https://site/${file}`]: body,
  });
}
const check = (language: Language = 'en', of: AgeSet = age) => fetchRelease(of, language, 'https://site/');

beforeEach(() => void (globalThis.indexedDB = new IDBFactory()));
afterEach(() => vi.unstubAllGlobals());

it('stores nothing before the first release, offline, or when the download is wrong', async () => {
  const parts = { [age]: { stories: [changed] } };
  site(0, {}, { file: null, sha256: null });
  await check();
  vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('offline')));
  await check();
  for (const wrong of [{ sha256: 'something else' }, { file: '../other.json' }, { file: 'gone.json' }]) {
    site(1, parts, { parts: { [age]: { file: `release-1-${age}-abc.json`, sha256: hash('x'), ...wrong } } });
    expect(await check()).toBeUndefined();
  }
  site(1, parts, { withdrawn: null });
  await check();
  wholeSite(1, { sha256: 'something else' });
  await check();
  wholeSite(1, {}, { number: 2 });
  await check();
  wholeSite(1, {}, { stories: null });
  await check();
  expect(await savedReleases()).toEqual([]);
});

it('downloads only the age set and language that is played, and nothing twice', async () => {
  const parts = { [age]: { stories: [changed] }, [`${age}-mr`]: { translations: texts }, '41-75': { stories: [added] } };
  site(1, parts);
  expect(await check()).toEqual({ number: 1, stories: [changed], withdrawn: [], translations: {} });
  expect(asked).toEqual(['latest.json', `release-1-${age}-abc.json`]);

  site(1, parts);
  expect(await check()).toBeUndefined();
  expect(asked).toEqual(['latest.json']);

  expect(await check('mr')).toEqual({ number: 1, stories: [], withdrawn: [], translations: texts });
  expect(asked.slice(1)).toEqual(['latest.json', `release-1-${age}-mr-abc.json`]);
  expect(await savedReleases()).toEqual([{ number: 1, stories: [changed], withdrawn: [], translations: texts }]);
});

it('stores a newer version for the next start, skips parts that stayed the same, and never goes back', async () => {
  const parts = { [age]: { stories: [changed] }, [`${age}-mr`]: { translations: texts } };
  site(1, parts);
  await check('mr');
  const later = { ...added, id: 'later', subject: 'gardening' };
  site(2, { ...parts, [age]: { stories: [changed, added, later] } }, { withdrawn: ['old'] });
  expect(await check('mr')).toBeUndefined();
  expect(asked).toEqual(['latest.json', `release-2-${age}-abc.json`]);
  const second = { number: 2, stories: [changed, added], withdrawn: ['old'], translations: texts };
  expect(await savedReleases()).toEqual([second]);

  site(1, parts);
  await check('mr');
  expect(await savedReleases()).toEqual([second]);
});

it('works with a review site without parts, and keeps what an older app stored', async () => {
  wholeSite(1);
  expect(await check()).toMatchObject({ number: 1, stories: [changed, added] });
  expect(await check()).toBeUndefined();
  site(2, { [age]: { stories: [added] } });
  expect(await check()).toBeUndefined();
  expect((await savedReleases()).map((r) => [r.number, r.stories.length])).toEqual([[1, 2], [2, 1]]);
});

it('can play all built-in stories, and rejects broken ones', () => {
  expect(PROBLEMS.filter((p) => !isPlayable(p))).toEqual([]);
  const { cards } = PROBLEMS[0];
  const broken: object[] = [
    { cards: { ...cards, 1: { ...cards[1], left: { ...cards[1].left, next: 'nowhere' } } } },
    { cards: { ...cards, 1: { ...cards[1], left: { ...cards[1].left, next: '1' } } } },
    { cards: undefined },
    { title: ' ' },
    { source: { title: 'x', url: 'javascript:alert(1)' } },
    { help: ['unknown'] },
  ];
  for (const part of broken) expect(isPlayable({ ...PROBLEMS[0], ...part })).toBe(false);
});

it('replaces, adds and takes out stories without moving the others to another week', () => {
  const { ageSet, subject, id } = PROBLEMS[0];
  const before = storiesOf(ageSet, subject).map((s) => s.id);
  const progress = reduce(NEW_PROGRESS, { type: 'pickAge', age: ageSet, today: '2026-12-25' });
  const week = (n: number) => storiesOfWeek(progress.players[ageSet]!, ageSet, n).map((s) => s.id);
  const second = week(1);
  applyRelease({ stories: [changed, added], withdrawn: [id] });
  expect(storiesOf(ageSet, subject).map((s) => s.id)).toEqual([...before, added.id]);
  expect(storyById(id)?.title).toBe('A better title');
  expect(week(0)).not.toContain(id);
  expect(week(1)).toEqual(second);
});
