import 'fake-indexeddb/auto';
import { createHash } from 'node:crypto';
import { afterEach, expect, it, vi } from 'vitest';
import { isPlayable } from '../content/playable';
import { PROBLEMS } from '../content/problems';
import { applyRelease, storiesOf, storyById } from '../content/subjects';
import { NEW_PROGRESS, reduce, storiesOfWeek } from '../game/progress';
import { fetchRelease, savedRelease } from './releases';

const changed = { ...PROBLEMS[0], title: 'A better title' };
const added = { ...PROBLEMS[0], id: 'a-new-story' };

/** Answers like the review site, with parts replaced to make it wrong. */
function site(number: number, latest: object = {}, release: object = {}) {
  const body = JSON.stringify({ format: 1, number, at: '', stories: [changed, added], withdrawn: [], audio: {}, ...release });
  const file = `release-${number}-abc.json`;
  const sha256 = createHash('sha256').update(body).digest('hex');
  const files: Record<string, string> = {
    'https://site/latest.json': JSON.stringify({ format: 1, number, at: '', file, sha256, ...latest }),
    [`https://site/${file}`]: body,
  };
  vi.stubGlobal('fetch', async (url: string) => new Response(files[url], { status: files[url] ? 200 : 404 }));
}
const check = async () => fetchRelease(await savedRelease(), 'https://site/');

afterEach(() => vi.unstubAllGlobals());

it('stores nothing before the first release, offline, or when the download is wrong', async () => {
  site(0, { file: null, sha256: null });
  await check();
  vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('offline')));
  await check();
  site(1, { sha256: 'something else' });
  await check();
  site(1, { file: '../other.json' });
  await check();
  site(1, {}, { number: 2 });
  await check();
  site(1, {}, { stories: null });
  await check();
  expect(await savedRelease()).toBeUndefined();
});

it('stores a newer release without the stories this version can’t show, and never an older one', async () => {
  site(2, {}, { stories: [changed, added, { ...added, id: 'later', subject: 'gardening' }] });
  await check();
  expect(await savedRelease()).toEqual({ number: 2, stories: [changed, added], withdrawn: [] });
  site(1, {}, { stories: [] });
  await check();
  expect((await savedRelease())?.number).toBe(2);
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
