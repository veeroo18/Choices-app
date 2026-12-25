import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import type { Progress } from '../game/progress';
import { indexedDbStore } from './indexedDbStore';

it('returns what was saved, also after reopening', async () => {
  const progress: Progress = { ageGroup: '17-40', answers: { a: 'left' }, reviewing: 'a' };
  expect(await indexedDbStore('test').load()).toBeUndefined();
  await indexedDbStore('test').save(progress);
  expect(await indexedDbStore('test').load()).toEqual(progress);
});
