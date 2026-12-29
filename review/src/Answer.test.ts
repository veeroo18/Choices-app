import { expect, it } from 'vitest';
import { PROBLEMS } from '../../src/content/problems';
import { stepsFor } from './Answer';
import { recognise } from './recognition';
import { EMPTY, reduce, statusOf, type Person, type State } from './rules';

const story = PROBLEMS.find((p) => p.ageSet === '18-40' && p.subject === 'relations')!;
const me: Person = { id: 'p', name: 'Expert', role: 'psychologist' };
const state: State = { ...EMPTY, ownField: true, people: [me], stories: [story], months: [[story.id]] };
const remarks = [
  { part: '1', text: 'A shorter word' },
  { part: 'story', text: 'A warmer tone' },
];
const after = (canWait: boolean) =>
  stepsFor(story.id, 1, remarks, canWait).reduce((s, action) => {
    const next = reduce(s, action, me, '2026-12-26T10:00:00.000Z');
    expect(next).not.toBe(s);
    return next;
  }, reduce(state, { type: 'played', storyId: story.id }, me, '2026-12-26T09:00:00.000Z'));

it('approves the story when the suggestion can wait, and keeps every remark', () => {
  const next = after(true);
  expect(statusOf(next, story)).toBe('record');
  expect(next.comments.map((c) => [c.part, c.text, c.kind, c.must])).toEqual([
    ['1', 'A shorter word', 'suggestion', false],
    ['story', 'A warmer tone', 'suggestion', false],
  ]);
});

it('holds the story back when something must be fixed first', () => {
  const next = after(false);
  expect(statusOf(next, story)).toBe('changes');
  expect(next.comments.map((c) => [c.part, c.text, c.must])).toEqual([
    ['1', 'A shorter word', true],
    ['story', 'A warmer tone', true],
  ]);
  expect(stepsFor(story.id, 1, [remarks[0]], false)).toMatchObject([{ verdict: 'changes', comment: 'Card 1: A shorter word' }]);
});

it('approves in one step when there is nothing to say', () => {
  expect(stepsFor(story.id, 1, [], true)).toEqual([{ type: 'review', storyId: story.id, version: 1, verdict: 'approve' }]);
});

it('counts both answers the same', () => {
  const count = (s: State) => recognise(s, Date.parse('2026-12-26T12:00:00Z')).contribution(me).all;
  expect([count(after(true)), count(after(false))]).toEqual([1, 1]);
});
