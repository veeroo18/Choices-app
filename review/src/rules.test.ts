import { expect, it } from 'vitest';
import { PROBLEMS, type Problem } from '../../src/content/problems';
import {
  EMPTY,
  fieldsOf,
  partsOf,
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

const admin: Person = { id: 'a', name: 'Admin', role: 'admin' };
const child: Person = { id: 'c', name: 'Child', role: 'child-psychologist' };
const adult: Person = { id: 'p', name: 'Adult', role: 'psychologist' };
const other: Person = { id: 'o', name: 'Other', role: 'counsellor' };

const kid = PROBLEMS.find((p) => p.ageSet === '8-12')!;
const grown = PROBLEMS.find((p) => p.ageSet === '18-40')!;
const start = (...months: Problem[][]): State => ({
  ...EMPTY,
  people: [admin, child, adult, other],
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
