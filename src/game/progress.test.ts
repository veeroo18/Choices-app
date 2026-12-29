import { expect, it } from 'vitest';
import type { AgeSet } from '../content/problems';
import { storiesOf, type SubjectId } from '../content/subjects';
import {
  isFirstStory,
  NEW_PROGRESS,
  nextStory,
  parseBackup,
  reduce,
  STORIES_PER_SUBJECT,
  storyPoints,
  unfinishedStories,
  weekIndex,
  weekView,
  withDefaults,
  type Action,
  type Progress,
} from './progress';

const FRIDAY = '2026-12-25';
const run = (progress: Progress, ...actions: Action[]) => actions.reduce(reduce, progress);
const start = (age: AgeSet = '18-40') =>
  run(
    NEW_PROGRESS,
    { type: 'pickAge', age, today: FRIDAY },
    { type: 'agree' },
    { type: 'pickSubjects', picks: ['finances', 'relations'] },
  );
it('keeps the language when a backup is opened or everything is deleted, and nothing else changes with it', () => {
  const before = start();
  const hindi = run(before, { type: 'setLanguage', language: 'hi' });
  expect(hindi).toEqual({ ...before, language: 'hi', languageChosen: true });
  const backup = parseBackup(JSON.stringify(before))!;
  expect(run(hindi, { type: 'restore', progress: backup }).language).toBe('hi');
  expect(run(hindi, { type: 'deleteAll' })).toEqual({ ...NEW_PROGRESS, language: 'hi' });
});

const player = (p: Progress) => p.players[p.age!]!;
const left: Action = { type: 'swipe', side: 'left' };
const right: Action = { type: 'swipe', side: 'right' };
const play = (p: Progress, storyId: string) =>
  run(p, { type: 'openStory', storyId }, { type: 'begin' }, left, left, left, right, { type: 'show', stage: 'card' }, left);

it('gives the same number of new stories a week for each open subject', () => {
  const { stories, done, saved } = weekView(player(start()), '18-40', FRIDAY);
  const count = (subject: string) => stories.filter((s) => s.subject === subject).length;
  expect(count('cyber-security')).toBe(STORIES_PER_SUBJECT);
  expect(count('finances')).toBe(STORIES_PER_SUBJECT);
  expect(count('relations')).toBe(STORIES_PER_SUBJECT);
  expect(stories).toHaveLength(3 * STORIES_PER_SUBJECT);
  expect(done).toBe(0);
  expect(saved).toEqual([]);
});

it('adds unplayed stories to the next weeks, and lets them go after four', () => {
  let p = start();
  const [played, ...unplayed] = weekView(player(p), '18-40', FRIDAY).stories;
  p = run(play(p, played.id), { type: 'closeStory' });
  const ids = (date: string) => weekView(player(p), '18-40', date).saved.map((s) => s.story.id);
  expect(ids('2026-12-28')).toEqual(unplayed.map((s) => s.id));
  // Four weeks count from Monday 21 December, so Sunday 17 January is the last day.
  expect(weekView(player(p), '18-40', '2026-12-28').saved[0].until).toBe('2027-01-17');
  expect(ids('2027-01-17')).toEqual(expect.arrayContaining(unplayed.map((s) => s.id)));
  for (const s of unplayed) expect(ids('2027-01-18')).not.toContain(s.id);
  // Finished ones stay for replays, and so does one that is half played.
  expect(weekView(player(p), '18-40', '2027-01-18').finishedBefore.map((s) => s.id)).toEqual([played.id]);
  p = run(p, { type: 'openStory', storyId: unplayed[0].id }, { type: 'begin' }, left);
  expect(ids('2027-01-18')).toContain(unplayed[0].id);
});

it('copes with weeks that have no stories yet', () => {
  const view = weekView(player(start()), '18-40', '2036-01-01');
  expect(view).toMatchObject({ stories: [], done: 0, saved: [], moreWritten: false });
});

it('takes any number of subjects that have stories, but at least one', () => {
  const p = start();
  const picks = (list: SubjectId[]) => reduce(p, { type: 'pickSubjects', picks: list }).players['18-40']!.picks;
  expect(picks(['finances'])).toEqual(['finances']);
  expect(picks(['finances', 'mind-wellness'])).toEqual(['finances']);
  expect(picks([])).toEqual(p.players['18-40']!.picks);
});

it('gives a new player subjects at the end of the first pages, and keeps the ones of others', () => {
  const fresh = reduce(NEW_PROGRESS, { type: 'pickAge', age: '8-12', today: '2026-12-28' });
  const done = reduce(fresh, { type: 'guide', open: false });
  expect(done.players['8-12']!.picks).toEqual(['finances', 'relations']);
  const own = reduce(done, { type: 'pickSubjects', picks: ['relations'] });
  expect(reduce(own, { type: 'guide', open: false }).players['8-12']!.picks).toEqual(['relations']);
  // Closed the app at the page for subjects of an older version.
  const stuck = { ...fresh, players: { '8-12': { ...fresh.players['8-12']!, guided: true } } };
  expect(withDefaults(stuck).players['8-12']!.picks).toEqual(['finances', 'relations']);
});

it('helps in the first story until it is closed, and not in a replay', () => {
  let p = start();
  const first = () => isFirstStory(p.players['18-40']!);
  const story = storiesOf('18-40', 'cyber-security')[0];
  p = reduce(p, { type: 'openStory', storyId: story.id });
  p = reduce(p, { type: 'begin' });
  for (let i = 0; i < 5; i++) {
    if (i === 4) p = reduce(p, { type: 'show', stage: 'card' });
    p = reduce(p, { type: 'swipe', side: 'left' });
  }
  expect(p.players['18-40']!.session!.stage).toBe('ending');
  expect(first()).toBe(true);
  expect(isFirstStory(reduce(p, { type: 'replay' }).players['18-40']!)).toBe(false);
  p = reduce(p, { type: 'closeStory' });
  expect(first()).toBe(false);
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
  const story = weekView(player(p), '18-40', FRIDAY).stories[0];
  const paused = run(p, { type: 'openStory', storyId: story.id }, { type: 'begin' }, left, left, left, right);
  expect(player(paused).session?.stage).toBe('pause');
  expect(reduce(paused, left)).toEqual(paused);
  const done = player(play(p, story.id));
  expect(done.session?.stage).toBe('ending');
  expect(done.stories[story.id].endings).toHaveLength(1);
  expect(weekView(done, '18-40', FRIDAY).done).toBe(1);
});

it('keeps what was chosen the first time, also when a story is played again', () => {
  const story = weekView(player(start()), '18-40', FRIDAY).stories[0];
  const once = play(start(), story.id);
  const first = player(once).stories[story.id].lastSwipes;
  const twice = run(once, { type: 'replay' }, { type: 'begin' }, right, right, right, left, { type: 'show', stage: 'card' }, right);
  expect(player(twice).stories[story.id]).toMatchObject({ firstSwipes: first, lastSwipes: ['right', 'right', 'right', 'left', 'right'] });
  // Someone who played before the first choices were kept: the latest ones known then count as the first.
  const { firstSwipes: _, ...old } = player(once).stories[story.id];
  const earlier: Progress = { ...once, players: { '18-40': { ...player(once), stories: { [story.id]: old } } } };
  const again = run(earlier, { type: 'replay' }, { type: 'begin' }, right, right, right, left, { type: 'show', stage: 'card' }, right);
  expect(player(again).stories[story.id].firstSwipes).toEqual(first);
});

it('starts a replay from the beginning, and gives a point only for the first finish', () => {
  const story = weekView(player(start()), '18-40', FRIDAY).stories[0];
  const once = play(start(), story.id);
  expect(storyPoints(player(once))).toBe(1);
  const again = run(once, { type: 'show', stage: 'done' }, { type: 'replay' });
  expect(player(again).session).toEqual({ storyId: story.id, swipes: [], stage: 'opening' });
  // The other answers all the way, to another ending.
  const other = run(again, { type: 'begin' }, right, right, right, left, { type: 'show', stage: 'card' }, right);
  expect(player(other).session!.gained).toMatchObject({ firstFinish: false, newEnding: true });
  expect(player(other).stories[story.id].endings).toHaveLength(2);
  expect(storyPoints(player(other))).toBe(1);
  expect(storyPoints(player(play(other, weekView(player(other), '18-40', FRIDAY).stories[1].id)))).toBe(2);
});

it('keeps the own answers, also in a backup, and can clear them', () => {
  const story = weekView(player(start()), '18-40', FRIDAY).stories[0];
  const p = run(
    play(start(), story.id),
    { type: 'say', habit: 'listener', answer: 'often' },
    { type: 'say', habit: 'speaker', answer: 'rarely' },
    { type: 'say', habit: 'speaker', answer: null },
    { type: 'learn', storyId: story.id, learnt: 'knew' },
  );
  const own = { said: { listener: 'often' }, learnt: { [story.id]: 'knew' } };
  expect(player(p)).toMatchObject(own);
  expect(player(p).said).toEqual(own.said);
  expect(player(parseBackup(JSON.stringify(p))!)).toMatchObject(own);
  // An answer this version doesn't know is left out, and a backup from before there were any still opens.
  const odd = { ...player(p), said: { listener: 'daily', pilot: 'often' }, learnt: null };
  expect(player(parseBackup(JSON.stringify({ ...p, players: { '18-40': odd } }))!)).toMatchObject({ said: {}, learnt: {} });
  const { said: _, learnt: __, ...old } = player(p);
  const before = { ...p, players: { '18-40': { ...old, secondThoughts: 1, weekStart: null } } };
  expect(player(parseBackup(JSON.stringify(before))!)).toMatchObject({ said: {}, learnt: {} });
  expect(player(withDefaults(before as unknown as Progress)).said).toEqual({});
});

it('offers a started story first, then the ones of this week, then nothing', () => {
  let p = start();
  const { stories } = weekView(player(p), '18-40', FRIDAY);
  expect(nextStory(player(p), '18-40', FRIDAY)).toEqual(stories[0]);
  p = run(p, { type: 'openStory', storyId: stories[2].id }, { type: 'begin' }, left);
  expect(nextStory(player(p), '18-40', FRIDAY)?.id).toBe(stories[2].id);
  for (const s of stories) p = play(run(p, { type: 'closeStory' }), s.id);
  expect(nextStory(player(p), '18-40', FRIDAY)).toBeUndefined();
});

it('keeps each age separate, and asks a parent only for the young ones', () => {
  const p = run(start(), { type: 'changeAge' }, { type: 'pickAge', age: '8-12', today: FRIDAY });
  expect(player(p)).toMatchObject({ parentAgreed: false, picks: [], readAloud: true });
  const back = run(p, { type: 'pickAge', age: '18-40', today: FRIDAY });
  expect(player(back).picks).toEqual(['finances', 'relations']);
});

it('restores a backup and refuses other files', () => {
  const p = start();
  expect(parseBackup(JSON.stringify(p))).toEqual(p);
  const noStories = JSON.stringify({ ...p, players: { '18-40': { ...player(p), stories: null } } });
  const broken = (change: object) => JSON.stringify({ ...p, players: { '18-40': { ...player(p), ...change } } });
  const picks = [['nonsense', 'finances'], ['finances', 'finances'], ['cyber-security', 'finances']].map((x) => broken({ picks: x }));
  const others = [...picks, broken({ extraWeeks: 'two' }), broken({ startedOn: 'soon' })];
  for (const bad of ['', '{}', 'null', '{"version":2,"players":{"8-12":{}}}', noStories, ...others]) expect(parseBackup(bad)).toBeNull();
});

it('keeps every story that was left part of the way through', () => {
  let p = start();
  const [a, b] = weekView(player(p), '18-40', FRIDAY).stories;
  p = run(p, { type: 'openStory', storyId: a.id }, { type: 'begin' }, left, right);
  p = run(p, { type: 'openStory', storyId: b.id }, { type: 'begin' }, left);
  expect(unfinishedStories(player(p)).sort()).toEqual([a.id, b.id].sort());
  p = run(p, { type: 'openStory', storyId: a.id });
  expect(player(p).session).toMatchObject({ storyId: a.id, swipes: ['left', 'right'], stage: 'card' });
  expect(unfinishedStories(player(p)).sort()).toEqual([a.id, b.id].sort());
});

it('welcomes a player back on the day they return after a week or more', () => {
  const visit = (p: Progress, today: string) => player(reduce(p, { type: 'visit', today })).backOn;
  expect(visit(start(), FRIDAY)).toBeNull();
  expect(visit(start(), '2026-12-31')).toBeNull();
  expect(visit(start(), '2027-01-01')).toBe('2027-01-01');
});

it('remembers the age that was played before, once a parent has agreed', () => {
  const picked = run(NEW_PROGRESS, { type: 'pickAge', age: '8-12', today: FRIDAY }, { type: 'changeAge' });
  expect(picked.lastAge).toBeNull();
  expect(run(start('8-12'), { type: 'changeAge' }).lastAge).toBe('8-12');
});

it('shows the guide to new players only, and again when they ask for it', () => {
  const fresh = run(NEW_PROGRESS, { type: 'pickAge', age: '18-40', today: FRIDAY });
  expect(player(fresh).guided).toBe(false);
  expect(player(run(fresh, { type: 'guide', open: false })).guided).toBe(true);
  expect(player(run(fresh, { type: 'guide', open: false }, { type: 'guide', open: true })).guided).toBe(false);

  // Saved, or backed up, before there was a guide and a language page.
  const { guided: _, ...before } = player(start());
  const { languageChosen: __, ...old } = { ...start(), players: { '18-40': before } };
  const loaded = withDefaults(old as unknown as Progress);
  expect(loaded.languageChosen).toBe(true);
  expect(player(loaded).guided).toBe(true);
  const restored = run(NEW_PROGRESS, { type: 'restore', progress: parseBackup(JSON.stringify(old))! });
  expect(restored.languageChosen).toBe(true);
  expect(player(restored).guided).toBe(true);

  // Someone who had stopped before choosing subjects never got to play.
  const early = { ...old, players: { '18-40': { ...before, picks: [] } } };
  expect(player(withDefaults(early as unknown as Progress)).guided).toBe(false);
  expect(withDefaults({ ...early, players: {} } as unknown as Progress).languageChosen).toBe(false);
});

it('keeps a pet name for each age, and players from before names lose nothing', () => {
  const named = run(start(), { type: 'setName', name: ' cutepuppy94 ' });
  expect(player(named).name).toBe('cutepuppy94');
  expect(player(run(named, { type: 'setName', name: '  ' })).name).toBe('cutepuppy94');
  expect(player(run(named, { type: 'pickAge', age: '41-75', today: FRIDAY })).name).toBe('');
  expect(player(parseBackup(JSON.stringify(named))!).name).toBe('cutepuppy94');

  const { name: _, ...before } = player(play(start(), weekView(player(start()), '18-40', FRIDAY).stories[0].id));
  const old = { ...start(), players: { '18-40': before } } as unknown as Progress;
  expect(player(withDefaults(old))).toEqual({ ...before, name: '' });
});
