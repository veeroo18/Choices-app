import { expect, it } from 'vitest';
import { PROBLEMS } from '../../src/content/problems';
import {
  canRelease,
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

const empty: State = {
  people: [admin, child, adult, other],
  edits: {},
  reviews: [],
  comments: [],
  recordings: {},
  live: {},
  releases: [],
  log: [],
  settings: { under18: 2, adults: 1, waitForAudio: true },
};
const kid = PROBLEMS.find((p) => p.ageSet === '8-12')!;
const grown = PROBLEMS.find((p) => p.ageSet === '18-40')!;
const run = (state: State, ...steps: [Person, Action][]) =>
  steps.reduce((s, [me, action]) => reduce(s, action, me, '2026-12-25T10:00:00Z'), state);
const approve = (id: string): Action => ({ type: 'review', storyId: id, verdict: 'approve' });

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
  expect(run(empty, [adult, { type: 'edit', story: grown }])).toBe(empty);
  expect(run(empty, [adult, { type: 'release', stories: [grown] }])).toBe(empty);
});

it('asks for a new review and a new recording after every edit', () => {
  const ready = run(
    empty,
    [adult, approve(grown.id)],
    [admin, { type: 'record', storyIds: [grown.id] }],
    [admin, { type: 'heard', storyId: grown.id }],
  );
  expect(statusOf(ready, grown)).toBe('ready');
  const released = run(ready, [admin, { type: 'release', stories: [grown] }]);
  expect(released.live[grown.id]).toBe(1);

  const story = withText(grown, [{ path: ['takeaway'], value: 'A new one.' }]);
  const edited = run(released, [admin, { type: 'edit', story }]);
  expect(versionOf(edited, grown.id)).toBe(2);
  expect(statusOf(edited, grown)).toBe('review');
  expect(canRelease(edited, [grown])).toBe(false);
  expect(edited.live[grown.id]).toBe(1);

  const approved = run(edited, [adult, approve(grown.id)]);
  expect(statusOf(approved, grown)).toBe('record');
  const again = run(
    approved,
    [admin, { type: 'record', storyIds: [grown.id] }],
    [adult, { type: 'heard', storyId: grown.id }],
  );
  expect(toSend(again, [grown])).toEqual([grown]);
});

it('lets one request for changes stop a story until its text changes or that reviewer approves', () => {
  const asked = run(empty, [adult, approve(grown.id)], [other, { type: 'review', storyId: grown.id, verdict: 'changes' }]);
  expect(statusOf(asked, grown)).toBe('changes');
  expect(statusOf(run(asked, [other, approve(grown.id)]), grown)).toBe('record');
});

it('releases the first month only as a whole', () => {
  const half = run(
    { ...empty, settings: { ...empty.settings, waitForAudio: false } },
    [adult, approve(grown.id)],
  );
  expect(canRelease(half, [grown, kid])).toBe(false);
  expect(canRelease(half, [grown])).toBe(true);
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
