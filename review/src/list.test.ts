import { expect, it } from 'vitest';
import { PROBLEMS } from '../../src/content/problems';
import { activeFilters, addressOf, filtersFrom, fits, found, monthName, monthToPrepare, NEW, outsideAges, REVIEWED, rowsOf, STEP, type Filters } from './list';
import { EMPTY, reduce, type Action, type Person, type State } from './rules';

const admin: Person = { id: 'a', name: 'Admin', role: 'admin' };
const child: Person = { id: 'c', name: 'Child', role: 'child-psychologist' };
const cyber: Person = { id: 'y', name: 'Cyber', role: 'cyber-expert' };
const checker: Person = { id: 'l', name: 'Language', role: 'language-checker' };

const AT = '2027-01-20T10:00:00.000Z';
const first = PROBLEMS.filter((p) => p.id.includes('cyber') || p.id.includes('relations')).slice(0, 12);
const second = first.map((p) => ({ ...p, id: `${p.id}-2` }));
const start: State = {
  ...EMPTY,
  ownField: true,
  people: [admin, child, cyber, checker],
  stories: [...first, ...second],
  months: [first.map((p) => p.id), second.map((p) => p.id)],
};
const usual = { view: 'all', age: 'all' } as const;
const all: Filters = { ...usual, states: [], subjects: [], month: null, shown: STEP };
const step = (state: State, me: Person, action: Action) => reduce(state, action, me, AT);
const rows = (state: State, me: Person) => rowsOf(state, me, 'en', {});

it('writes the filters in the address, and reads them back', () => {
  const filters: Filters = { view: 'you', age: '13-17', states: ['changes', NEW], subjects: ['finances', 'relations'], month: 0, shown: 60 };
  const address = addressOf('mr', filters);
  expect(address).toMatch(/^#language-mr\?/);
  expect(filtersFrom(addressOf('en', filters), 'en', usual)).toEqual(filters);
  expect(filtersFrom('stories', 'en', { view: 'you', age: '8-12' })).toEqual({ ...all, view: 'you', age: '8-12' });
});

it('leaves out what it does not know', () => {
  const odd = 'stories?view=x&age=1-2&state=<b>+missing+review&subject=x&month=-1&shown=1e9';
  expect(filtersFrom(odd, 'en', usual)).toEqual({ ...all, states: ['review'], shown: 1000 });
  // The states of a translation are others.
  expect(filtersFrom('language-mr?state=review+record', 'mr', usual).states).toEqual(['review']);
});

it('shows what waits longest first to the person, and the newest month first in everything', () => {
  const mine = found(rows(start, child), { ...all, view: 'you' });
  expect(mine.length).toBeGreaterThan(0);
  expect(mine.every((r) => r.story.ageSet === '8-12' || r.story.ageSet === '13-17')).toBe(true);
  expect(mine[0].month).toBe(1);
  expect(mine.at(-1)!.month).toBe(2);
  expect(found(rows(start, child), all)[0].month).toBe(2);
});

it('takes a story out of the own list once it is reviewed, and finds it under “Reviewed by you”', () => {
  const [{ story }] = found(rows(start, child), { ...all, view: 'you' });
  const after = step(start, child, { type: 'review', storyId: story.id, version: 1, verdict: 'approve' });
  const has = (f: Filters) => found(rows(after, child), f).some((r) => r.story.id === story.id);
  expect(has({ ...all, view: 'you' })).toBe(false);
  expect(has({ ...all, states: [REVIEWED] })).toBe(true);
});

it('gives the admin what needs the admin', () => {
  expect(rows(start, admin).some((r) => r.yours)).toBe(false);
  const { id } = first.find((p) => p.subject === 'cyber-security')!;
  const after = step(start, cyber, { type: 'review', storyId: id, version: 1, verdict: 'changes', comment: 'x' });
  expect(rows(after, admin).filter((r) => r.yours).map((r) => r.story.id)).toEqual([id]);
});

it('gives a language checker the translations that need a check', () => {
  const { id } = first[0];
  const translated = step(start, admin, { type: 'addTranslations', language: 'mr', translations: { [id]: { ...first[0], of: 1 } } });
  const own = (state: State) => rowsOf(state, checker, 'mr', {}).filter((r) => r.yours);
  expect(own(translated).map((r) => r.story.id)).toEqual([id]);
  const after = step(translated, checker, { type: 'reviewTranslation', language: 'mr', storyId: id, version: 1, verdict: 'approve' });
  expect(own(after)).toEqual([]);
  expect(rowsOf(after, checker, 'hi', {}).every((r) => r.status === 'missing')).toBe(true);
});

it('puts all filters together, and counts an option as if its own filter were off', () => {
  const list = rows(start, admin);
  const f: Filters = { ...all, age: '8-12', subjects: ['relations'], month: 2 };
  expect(found(list, f).every((r) => r.story.ageSet === '8-12' && r.story.subject === 'relations' && r.month === 2)).toBe(true);
  expect(activeFilters(f)).toBe(2);
  const cyberStories = list.filter((r) => fits(r, f, 'subjects') && r.story.subject === 'cyber-security');
  expect(cyberStories.length).toBeGreaterThan(0);
});

it('names a calendar month only once the first one is in the app', () => {
  expect(monthName(start, 2)).toBe('Month 2');
  const out = { ...start, releases: [{ at: '2026-12-31T20:00:00.000Z', by: 'a', stories: 12 }], live: Object.fromEntries(first.map((p) => [p.id, 1])) };
  // It is already January in India.
  expect(monthName(out, 1)).toBe('Month 1, January 2027');
  expect(monthName(out, 13)).toBe('Month 13, January 2028');
  expect(monthName(out, 0)).toBe('Written by reviewers');
  expect([monthToPrepare(start), monthToPrepare(out)]).toEqual([1, 2]);
});

it('knows which ages are not for a child psychologist', () => {
  expect([outsideAges(child, '41-75'), outsideAges(child, '8-12'), outsideAges(child, 'all'), outsideAges(cyber, '41-75')]).toEqual([true, false, false, false]);
});
