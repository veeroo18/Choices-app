import { expect, it } from 'vitest';
import { PROBLEMS, type Problem } from '../../src/content/problems';
import { TRANSLATIONS } from '../../src/content/translations';
import { newerInApp } from './newer';
import { EMPTY, reduce, textOf, translationOf, translationStatus, versionOf, type Person, type State } from './rules';

const admin: Person = { id: 'a', name: 'Admin', role: 'admin' };
const [plain, translated] = [PROBLEMS[1], PROBLEMS[0]];
const old = (p: Problem): Problem => ({ ...structuredClone(p), title: 'Old title', takeaway: 'Old.' });
const texts = TRANSLATIONS.mr![translated.id];
const site = (...stories: Problem[]): State => ({
  ...EMPTY,
  people: [admin],
  stories,
  months: [stories.map((s) => s.id)],
  translations: { mr: { [translated.id]: [{ ...texts, title: 'जुनं' }] } },
});
const send = (state: State) => newerInApp(state).steps.reduce((s, step) => {
  const next = reduce(s, step, admin, '2026-12-29T12:00:00.000Z');
  expect(next).not.toBe(s);
  return next;
}, state);

it('brings the newer texts in as a new version, once', () => {
  const before = site(old(plain), old(translated));
  expect(newerInApp(before)).toMatchObject({ stories: 2, translations: 1, changedHere: [] });
  const after = send(before);
  for (const p of [plain, translated]) {
    expect(versionOf(after, p.id)).toBe(2);
    expect(textOf(after, after.stories.find((s) => s.id === p.id)!)).toEqual(p);
  }
  expect(translationOf(after, 'mr', translated.id)).toMatchObject({ version: 2, of: 2, title: texts.title });
  expect(translationStatus(after, 'mr', translated.id)).not.toBe('old');
  expect(newerInApp(after).steps).toEqual([]);
});

it('goes on where it stopped', () => {
  const before = site(old(plain), old(translated));
  const half = newerInApp(before).steps.slice(0, 1).reduce((s, step) => reduce(s, step, admin, ''), before);
  expect(newerInApp(half).steps).toHaveLength(2);
  expect(newerInApp(send(half)).steps).toEqual([]);
});

it('keeps a text that was changed on the site', () => {
  const edited = reduce(
    site(old(plain)),
    { type: 'edit', storyId: plain.id, version: 1, changes: [{ path: ['takeaway'], value: 'Corrected.' }] },
    admin,
    '',
  );
  expect(newerInApp(edited)).toMatchObject({ steps: [], changedHere: ['Old title'] });
});

it('offers nothing when both sides have the same texts', () => {
  const same = { ...site(plain), translations: {} };
  expect(newerInApp(same)).toEqual({ steps: [], stories: 0, translations: 0, changedHere: [] });
});
