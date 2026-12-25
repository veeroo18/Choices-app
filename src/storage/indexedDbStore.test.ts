import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { expect, it } from 'vitest';
import { NEW_PROGRESS, reduce } from '../game/progress';
import { indexedDbStore } from './indexedDbStore';

it('returns what was saved, also after reopening', async () => {
  const progress = reduce(NEW_PROGRESS, { type: 'pickAge', age: '18-40', today: '2026-12-25' });
  expect(await indexedDbStore('test').load()).toBeUndefined();
  await indexedDbStore('test').save(progress);
  expect(await indexedDbStore('test').load()).toEqual(progress);
});

it('drops the answers to the placeholder cards of the first version', async () => {
  const old = await openDB('old', 1, { upgrade: (db) => void db.createObjectStore('progress') });
  await old.put('progress', { ageGroup: '18-40', answers: {}, reviewing: null }, 'player');
  old.close();
  expect(await indexedDbStore('old').load()).toBeUndefined();
});
