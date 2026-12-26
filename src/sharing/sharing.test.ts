import { expect, it } from 'vitest';
import { PROBLEMS } from '../content/problems';
import { NEW_PROGRESS, parseBackup, reduce, type Action, type Progress } from '../game/progress';
import { inBoth, NOTHING, read, sharedWith } from './settings';
import { eventBetween, faultOf, stepBetween } from './totals';

const all = { google: 'G-ABC1234567', meta: '1234567890123456', counts: true, errors: true, path: true };
const adult = reduce(NEW_PROGRESS, { type: 'pickAge', age: '18-40', today: '2026-12-26' });
const player = (p: Progress) => p.players['18-40']!;

it('shares nothing with anyone under 18, whatever is switched on', () => {
  expect(sharedWith(all, '8-12')).toEqual([]);
  expect(sharedWith(all, '13-17')).toEqual([]);
  expect(sharedWith(all, null)).toEqual([]);
  expect(sharedWith(all, '18-40')).toEqual(['counts', 'path', 'googlePages', 'meta']);
  expect(sharedWith(NOTHING, '41-75')).toEqual([]);
});

it('takes only ids of the right form, and turns off everything it doesn’t know', () => {
  expect(read(all)).toEqual(all);
  expect(read({ google: 'G-1&x=<script>', meta: 12, counts: 'yes' })).toEqual(NOTHING);
  expect(read(null)).toEqual(NOTHING);
});

it('turns things off at once, but adds none during a visit', () => {
  expect(inBoth(NOTHING, all)).toEqual(NOTHING);
  expect(inBoth(all, NOTHING)).toEqual(NOTHING);
  expect(inBoth(all, { ...all, google: null })).toEqual({ ...all, google: null });
});

it('remembers each answer, and asks again after a backup is opened', () => {
  expect(player(adult)).toMatchObject({ asked: [], agreed: [], counts: true });
  let next = reduce(adult, { type: 'answerSharing', shared: ['counts', 'googlePages'], agreed: [] });
  expect(player(next)).toMatchObject({ asked: ['counts', 'googlePages'], agreed: [] });
  next = reduce(next, { type: 'share', item: 'googlePages', on: true });
  next = reduce(next, { type: 'share', item: 'googlePages', on: true });
  expect(player(next).agreed).toEqual(['googlePages']);
  expect(player(parseBackup(JSON.stringify(next))!)).toMatchObject({ asked: [], agreed: [] });
  expect(player(reduce(next, { type: 'share', item: 'googlePages', on: false })).agreed).toEqual([]);
});

it('counts each step of a first play once, and no replay', () => {
  const story = PROBLEMS.find((p) => p.ageSet === '18-40')!.id;
  let now = adult;
  const act = (...actions: Action[]) =>
    actions.flatMap((action) => {
      const before = player(now);
      now = reduce(now, action);
      return stepBetween(before, player(now)) ?? [];
    });
  const swipe: Action = { type: 'swipe', side: 'left' };
  const play: Action[] = [swipe, swipe, swipe, swipe, { type: 'show', stage: 'card' }, swipe, { type: 'show', stage: 'path' }];
  const steps = act({ type: 'openStory', storyId: story }, { type: 'begin' }, ...play);
  expect(steps).toEqual(['start', '1', '2', '3', '4', 'end'].map((step) => ({ story, step })));
  expect(act({ type: 'replay' }, { type: 'begin' }, ...play)).toEqual([]);
});

it('names each step for Google, replays too, and never what was chosen', () => {
  const story = PROBLEMS.find((p) => p.ageSet === '18-40')!.id;
  const eventsWith = (side: 'left' | 'right') => {
    let now = adult;
    const swipe: Action = { type: 'swipe', side };
    const play: Action[] = [swipe, swipe, swipe, swipe, { type: 'show', stage: 'card' }, swipe, { type: 'show', stage: 'path' }];
    const all: Action[] = [
      { type: 'openStory', storyId: story }, { type: 'begin' }, ...play, { type: 'replay' }, { type: 'begin' }, ...play,
      { type: 'closeStory' }, { type: 'openStory', storyId: story }, { type: 'begin' }, { type: 'closeStory' },
    ];
    return all.flatMap((action) => {
      const before = player(now);
      now = reduce(now, action);
      return eventBetween(before, player(now)) ?? [];
    });
  };
  const events = ['story_start', 'story_swipe_1', 'story_swipe_2', 'story_swipe_3', 'story_swipe_4', 'story_end', 'story_replay', 'story_replay_end', 'story_replay'];
  expect(eventsWith('left')).toEqual(events);
  expect(eventsWith('right')).toEqual(events);
});

it('reports faults of the app without addresses, and none of browser extensions', () => {
  const error = new TypeError('Failed to load https://choices.test/a?name=Neha now');
  error.stack = 'TypeError: x\n    at f (https://choices.test/assets/index-abc.js:10:20)';
  expect(faultOf(error, 'https://choices.test')).toEqual({
    message: 'TypeError: Failed to load (address) now',
    place: 'index-abc.js:10:20',
  });
  error.stack = 'TypeError: x\n    at f (chrome-extension://abc/x.js:1:2)';
  expect(faultOf(error, 'https://choices.test')).toBeNull();
  expect(faultOf('text', 'https://choices.test')).toBeNull();
});
