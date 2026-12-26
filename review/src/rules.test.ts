import { expect, it } from 'vitest';
import { PROBLEMS, type Problem } from '../../src/content/problems';
import {
  approvals,
  EMPTY,
  fieldsOf,
  partsOf,
  liveCount,
  reduce,
  statusOf,
  toSend,
  versionOf,
  waitsFor,
  withText,
  type Action,
  type Person,
  type State,
} from './rules';
import { recognise } from './recognition';

const admin: Person = { id: 'a', name: 'Admin', role: 'admin' };
const child: Person = { id: 'c', name: 'Child', role: 'child-psychologist' };
const adult: Person = { id: 'p', name: 'Adult', role: 'psychologist' };
const other: Person = { id: 'o', name: 'Other', role: 'counsellor' };

const finance: Person = { id: 'f', name: 'Finance', role: 'finance-consultant' };

const kid = PROBLEMS.find((p) => p.ageSet === '8-12' && p.subject === 'relations')!;
const grown = PROBLEMS.find((p) => p.ageSet === '18-40' && p.subject === 'relations')!;
const money = PROBLEMS.find((p) => p.ageSet === '8-12' && p.subject === 'finances')!;
const start = (...months: Problem[][]): State => ({
  ...EMPTY,
  ownField: true,
  people: [admin, child, adult, other, finance],
  stories: months.flat(),
  months: months.map((m) => m.map((s) => s.id)),
});
const empty = start([kid], [grown]);
const AT = '2026-12-25T10:00:00.000Z';
const run = (state: State, ...steps: [Person, Action][]) =>
  steps.reduce((s, [me, action]) => reduce(s, action, me, AT), state);
const approve = (id: string, version = 1): Action => ({ type: 'review', storyId: id, version, verdict: 'approve' });
const newTakeaway = (story: Problem, version = 1): Action => ({
  type: 'edit',
  storyId: story.id,
  version,
  changes: [{ path: ['takeaway'], value: 'A new one.' }],
});

it('needs two approvals for a story for children, one of them by a child psychologist', () => {
  const withoutChildExpert = run(empty, [adult, approve(kid.id)], [other, approve(kid.id)]);
  expect(statusOf(withoutChildExpert, kid)).toBe('review');
  expect(waitsFor(withoutChildExpert, kid, child)).toBe(true);
  expect(statusOf(run(withoutChildExpert, [child, approve(kid.id)]), kid)).toBe('record');
  expect(statusOf(run(empty, [child, approve(kid.id)]), kid)).toBe('review');
  expect(statusOf(run(empty, [child, approve(kid.id)], [child, approve(kid.id)]), kid)).toBe('review');
});

it('keeps the last place of a story for children for a child psychologist', () => {
  const one = run(empty, [adult, approve(kid.id)]);
  expect(waitsFor(one, kid, other)).toBe(false);
  expect(waitsFor(one, kid, child)).toBe(true);
});

it('does not let the admin approve a story or a reviewer change one', () => {
  expect(run(empty, [admin, approve(grown.id)])).toBe(empty);
  expect(run(empty, [adult, newTakeaway(grown)])).toBe(empty);
  expect(run({ ...start([grown]), settings: { ...EMPTY.settings, waitForAudio: false } }, [adult, approve(grown.id)], [adult, { type: 'release' }]).live).toEqual({});
});

it('asks for a new review and a new recording after every edit', () => {
  const heard: Action = { type: 'heard', storyId: grown.id, recordedAt: AT };
  const record: Action = { type: 'record', storyIds: [grown.id] };
  const ready = run(start([grown]), [adult, approve(grown.id)], [admin, record], [admin, heard]);
  expect(statusOf(ready, grown)).toBe('ready');
  const released = run(ready, [admin, { type: 'release' }]);
  expect(released.live[grown.id]).toBe(1);

  const edited = run(released, [admin, newTakeaway(grown)]);
  expect(versionOf(edited, grown.id)).toBe(2);
  expect(statusOf(edited, grown)).toBe('review');
  expect(toSend(edited)).toEqual([]);
  expect(edited.live[grown.id]).toBe(1);
  expect(run(edited, [admin, record], [adult, heard])).toBe(edited);

  const again = run(edited, [adult, approve(grown.id, 2)], [admin, record], [adult, heard]);
  expect(toSend(again)).toEqual([grown]);
});

it('ignores a review or an edit of a text that has changed meanwhile', () => {
  const edited = run(empty, [admin, newTakeaway(grown)]);
  expect(run(edited, [adult, approve(grown.id)])).toBe(edited);
  expect(run(edited, [admin, newTakeaway(grown)])).toBe(edited);
});

it('sends a recording that was added after the release', () => {
  const noWait: Action = { type: 'settings', settings: { ...EMPTY.settings, waitForAudio: false } };
  const out = run(start([grown]), [admin, noWait], [adult, approve(grown.id)], [admin, { type: 'release' }]);
  expect(out.audio).toEqual({});
  const recorded = run(out, [admin, { type: 'record', storyIds: [grown.id] }]);
  expect(toSend(recorded)).toEqual([]);
  const heard = run(recorded, [adult, { type: 'heard', storyId: grown.id, recordedAt: AT }]);
  expect(toSend(heard)).toEqual([grown]);
  const sent = run(heard, [admin, { type: 'release' }]);
  expect(sent.audio).toEqual({ [grown.id]: AT });
  expect(toSend(sent)).toEqual([]);
});

it('keeps a story out of the app after it was taken out, until its text has changed', () => {
  const noWait: Action = { type: 'settings', settings: { ...EMPTY.settings, waitForAudio: false } };
  const out = run(
    start([grown]),
    [admin, noWait],
    [adult, approve(grown.id)],
    [admin, { type: 'release' }],
    [admin, { type: 'withdraw', storyId: grown.id }],
  );
  expect(out.live).toEqual({});
  expect(toSend(out)).toEqual([]);
  const changed = run(out, [admin, newTakeaway(grown)], [adult, approve(grown.id, 2)]);
  expect(toSend(changed)).toEqual([grown]);
  expect(run(changed, [admin, { type: 'release' }]).withdrawn).toEqual({});
});

it('stops someone whose access is closed, and keeps what they approved', () => {
  const closed = run(start([grown]), [adult, approve(grown.id)], [admin, { type: 'closePerson', id: adult.id, closed: true }]);
  expect(statusOf(closed, grown)).toBe('record');
  const them = closed.people.find((p) => p.id === adult.id)!;
  expect(run(closed, [them, approve(grown.id)])).toBe(closed);
  expect(run(closed, [admin, { type: 'removePerson', id: adult.id }])).toBe(closed);
});

it('lets one request for changes stop a story until its text changes or that reviewer approves', () => {
  const asked = run(empty, [adult, approve(grown.id)], [other, { type: 'review', storyId: grown.id, version: 1, verdict: 'changes' }]);
  expect(statusOf(asked, grown)).toBe('changes');
  expect(statusOf(run(asked, [other, approve(grown.id)]), grown)).toBe('record');
});

it('releases a month only as a whole, and after the months before it', () => {
  const noAudio = (state: State): State => ({ ...state, settings: { ...state.settings, waitForAudio: false } });
  const one = noAudio(start([grown, kid]));
  expect(toSend(run(one, [adult, approve(grown.id)]))).toEqual([]);
  const two = run(noAudio(start([kid], [grown])), [adult, approve(grown.id)]);
  expect(toSend(two)).toEqual([]);
  expect(toSend(run(two, [adult, approve(kid.id)], [child, approve(kid.id)]))).toEqual([kid, grown]);
});

it('can change every text a player sees, within the limits the stories already keep', () => {
  for (const story of PROBLEMS)
    for (const part of partsOf(story))
      for (const field of fieldsOf(story, part)) {
        expect(field.value.length, `${story.id} ${part} ${field.name}`).toBeLessThanOrEqual(field.max);
        const changed = withText(story, [{ path: field.path, value: 'New text' }]);
        const values = (s: typeof story) => partsOf(s).flatMap((p) => fieldsOf(s, p).map((f) => f.value));
        expect(values(changed).filter((v, i) => v !== values(story)[i])).toEqual(['New text']);
      }
});

it('lets people review only in their own profession, and needs someone who knows the subject', () => {
  const state = start([money]);
  expect(run(state, [adult, approve(money.id)])).toBe(state);
  const one = run(state, [child, approve(money.id)]);
  expect(statusOf({ ...one, settings: { ...one.settings, under18: 1 } }, money)).toBe('review');
  expect(approvals(one, money).subjectExpertMissing).toBe(true);
  expect(waitsFor(one, money, finance)).toBe(true);
  expect(statusOf(run(one, [finance, approve(money.id)]), money)).toBe('record');
});

it('keeps the steps from before that rule, but no longer counts their approvals', () => {
  const site: Person = { id: 'site', name: 'The site', role: 'admin' };
  const before = run({ ...start([money]), ownField: false }, [child, approve(money.id)], [adult, approve(money.id)]);
  expect(statusOf(before, money)).toBe('record');
  const after = run(before, [site, { type: 'ownField' }]);
  expect(after.reviews).toHaveLength(2);
  expect(statusOf(after, money)).toBe('review');
  expect(run(before, [admin, { type: 'ownField' }])).toBe(before);
});

/** Both stories are in the app, and a story counts for voting and writing from the first one. */
const open = run(
  start([kid, money]),
  [admin, { type: 'settings', settings: { ...EMPTY.settings, waitForAudio: false } }],
  [admin, { type: 'limits', limits: { vote: 1, write: 1 } }],
  ...([[child, kid], [adult, kid], [child, money], [finance, money]] as const).map(([p, s]): [Person, Action] => [p, approve(s.id)]),
  [finance, { type: 'played', storyId: money.id }],
  [admin, { type: 'release' }],
);

it('counts a review once every ending was seen and the story is in the app', () => {
  expect(liveCount(open, finance)).toBe(1);
  expect(liveCount(open, adult)).toBe(0);
  expect(liveCount(run(open, [adult, { type: 'played', storyId: kid.id }]), adult)).toBe(1);
  expect(run(open, [finance, { type: 'played', storyId: money.id }])).toBe(open);
});

it('takes votes only for stories and ideas outside the own profession', () => {
  const vote = (id: string, on = true): Action => ({ type: 'vote', id, on });
  expect(run(open, [finance, vote(money.id)])).toBe(open);
  expect(run(open, [adult, vote(money.id)])).toBe(open);
  const voted = run(open, [finance, vote(kid.id)]);
  expect(voted.votes).toEqual({ [kid.id]: ['f'] });
  expect(run(voted, [finance, vote(kid.id)])).toBe(voted);
  expect(run(voted, [finance, vote(kid.id, false)]).votes).toEqual({ [kid.id]: [] });
  const ideas = run(open, [finance, { type: 'idea', text: 'Mine' }], [other, { type: 'idea', text: 'Theirs' }]);
  expect(run(ideas, [finance, vote('i1')])).toBe(ideas);
  expect(run(ideas, [finance, vote('i2')]).votes).toEqual({ i2: ['f'] });
});

it('takes a story from a reviewer who has earned it, and lets others approve it', () => {
  const mine = { ...money, id: 'my-story' };
  expect(run(open, [adult, { type: 'sendStory', story: { ...kid, id: 'my-story' } }])).toBe(open);
  expect(run(open, [finance, { type: 'sendStory', story: { ...kid, id: 'my-story' } }])).toBe(open);
  const sent = run(open, [finance, { type: 'sendStory', story: mine }]);
  expect(sent.authors).toEqual({ 'my-story': 'f' });
  expect(run(sent, [finance, approve('my-story')])).toBe(sent);
  const second: Person = { ...finance, id: 'f2' };
  const two = { ...sent, people: [...sent.people, second] };
  expect(toSend(run(two, [child, approve('my-story')], [second, approve('my-story')]))).toEqual([mine]);
});

it('keeps what a solved note has earned when the note is opened again', () => {
  const note: Action = { type: 'comment', storyId: grown.id, part: '1', text: 'A note', must: false };
  const written = run(empty, [adult, note]);
  const { id } = written.comments[0];
  const solve = (done: boolean): Action => ({ type: 'solve', id, done });
  const earned = (state: State) => recognise(state, Date.parse(AT)).contribution(adult).all;
  expect(earned(run(written, [adult, solve(true)]))).toBe(0);
  const solved = run(written, [admin, solve(true)]);
  expect(earned(solved)).toBe(1);
  expect(earned(run(solved, [admin, solve(false)]))).toBe(1);
  expect(earned(run(solved, [admin, solve(false)], [adult, solve(true)]))).toBe(1);
  expect(earned(run(solved, [admin, solve(false)], [admin, solve(true)]))).toBe(1);
});
