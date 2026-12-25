import { expect, it } from 'vitest';
import type { AgeSet } from '../content/problems';
import {
  earnedBadges,
  NEW_PROGRESS,
  parseBackup,
  reduce,
  skillLevels,
  weekIndex,
  weekView,
  type Action,
  type Progress,
} from './progress';

const FRIDAY = '2026-12-25';
const run = (progress: Progress, ...actions: Action[]) => actions.reduce(reduce, progress);
const start = (age: AgeSet = '17-40') =>
  run(
    NEW_PROGRESS,
    { type: 'pickAge', age, today: FRIDAY },
    { type: 'agree' },
    { type: 'pickSubjects', picks: ['finances', 'relations'] },
  );
const player = (p: Progress) => p.players[p.age!]!;
const left: Action = { type: 'swipe', side: 'left' };
const right: Action = { type: 'swipe', side: 'right' };
const play = (p: Progress, storyId: string) =>
  run(p, { type: 'openStory', storyId }, { type: 'begin' }, left, left, left, right, { type: 'show', stage: 'card' }, left);

it('gives three stories a week, one from each open subject', () => {
  const { stories, done } = weekView(player(start()), '17-40', FRIDAY);
  expect(stories.map((s) => s.subject)).toEqual(['cyber-security', 'finances', 'relations']);
  expect(done).toBe(0);
});

it('needs two subjects, and only takes ones that have stories', () => {
  const p = start();
  expect(reduce(p, { type: 'pickSubjects', picks: ['finances'] })).toEqual(p);
  expect(reduce(p, { type: 'pickSubjects', picks: ['finances', 'mind-wellness'] })).toEqual(p);
});

it('starts a new week on Monday, whatever day the player began', () => {
  const p = player(start());
  expect(weekIndex(p, '2026-12-27')).toBe(0);
  expect(weekIndex(p, '2026-12-28')).toBe(1);
  expect(weekIndex(p, '2027-01-04')).toBe(2);
  expect(weekIndex(p, '2026-01-01')).toBe(0);
});

it('plays a story through the pause to the ending and remembers it', () => {
  const p = start();
  const story = weekView(player(p), '17-40', FRIDAY).stories[0];
  const paused = run(p, { type: 'openStory', storyId: story.id }, { type: 'begin' }, left, left, left, right);
  expect(player(paused).session?.stage).toBe('pause');
  expect(reduce(paused, left)).toEqual(paused);
  const done = player(play(p, story.id));
  expect(done.session?.stage).toBe('ending');
  expect(done.stories[story.id].endings).toHaveLength(1);
  expect(done.secondThoughts).toBe(1);
  expect(weekView(done, '17-40', FRIDAY).done).toBe(1);
  expect(earnedBadges(done, '17-40')).toEqual(expect.arrayContaining(['firstStory', 'secondThought']));
});

it('does not raise skills again for the same decisions', () => {
  const story = weekView(player(start()), '17-40', FRIDAY).stories[0];
  const once = play(start(), story.id);
  const twice = run(once, { type: 'replay', from: 'start' }, left, left, left, right, { type: 'show', stage: 'card' }, left);
  expect(skillLevels(player(twice).stories)).toEqual(skillLevels(player(once).stories));
  expect(player(twice).secondThoughts).toBe(1);
  expect(player(twice).session!.gained).toEqual({ levels: [], badges: [] });
});

it('reports the levels that a story raised', () => {
  let p = start();
  for (const s of weekView(player(p), '17-40', FRIDAY).stories) p = play(p, s.id);
  const levels = skillLevels(player(p).stories);
  const { gained } = player(p).session!;
  for (const { skill, level } of gained!.levels) expect(levels[skill].level).toBe(level);
  expect(gained!.badges).toContain('fullWeek');
  expect(earnedBadges(player(p), '17-40')).toContain('fullWeek');
});

it('keeps each age separate, and asks a parent only for the young ones', () => {
  const p = run(start(), { type: 'changeAge' }, { type: 'pickAge', age: '8-12', today: FRIDAY });
  expect(player(p)).toMatchObject({ parentAgreed: false, picks: [], readAloud: true });
  const back = run(p, { type: 'pickAge', age: '17-40', today: FRIDAY });
  expect(player(back).picks).toEqual(['finances', 'relations']);
});

it('restores a backup and refuses other files', () => {
  const p = start();
  expect(parseBackup(JSON.stringify(p))).toEqual(p);
  for (const bad of ['', '{}', 'null', '{"version":2,"players":{"8-12":{}}}']) expect(parseBackup(bad)).toBeNull();
});
