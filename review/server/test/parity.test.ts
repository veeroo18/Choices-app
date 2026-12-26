import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { PROBLEMS } from '../../../src/content/problems';
import { TRANSLATIONS } from '../../../src/content/translations';
import { clipsOf } from '../../src/clips';
import {
  EMPTY,
  reduce,
  replay,
  SITE,
  statusOf,
  toSend,
  TRANSLATED,
  translationOf,
  translationsToSend,
  translationStatus,
  versionOf,
  type Action,
  type Note,
  type State,
} from '../../src/rules';

const php = spawnSync('php', ['--version']).status === 0;

/** Always the same numbers for the same seed, so that a failure can be repeated. */
function numbers(seed: number) {
  return (below: number) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) % below;
  };
}

/** PHP writes an empty map as an empty list. */
const plain = (value: unknown) => JSON.parse(JSON.stringify(value).replaceAll('{}', '[]'));

const stories = ['8-12', '18-40'].flatMap((age) =>
  ['relations', 'finances'].map((subject) => PROBLEMS.find((p) => p.ageSet === age && p.subject === subject)!),
);
const people = [
  { id: 'a', name: 'Admin', role: 'admin' },
  { id: 'c', name: 'Child', role: 'child-psychologist' },
  { id: 'p', name: 'Psych', role: 'psychologist' },
  { id: 'o', name: 'Other', role: 'counsellor' },
  { id: 'f', name: 'Finance', role: 'finance-consultant' },
  { id: 'y', name: 'Cyber', role: 'cyber-expert' },
  { id: 'h', name: 'Health', role: 'health-expert' },
  { id: 'l', name: 'Language', role: 'language-checker' },
] as const;

const title = <T extends { title: string }>({ title }: T) => title;
const withoutTexts = (s: State) => ({
  ...s,
  stories: s.stories.map(({ id, ageSet, subject, title }) => ({ id, ageSet, subject, title })),
  edits: Object.entries(s.edits).map(([id, all]) => [id, all.map(title)]),
  translations: TRANSLATED.map((l) => Object.entries(s.translations[l] ?? {}).map(([id, all]) => [id, all.map((t) => [t.of, t.title])])),
});

/** The words of a story, as they would come from a file. */
const texts = (id: string) => TRANSLATIONS.mr![id] ?? { ...stories.find((s) => s.id === id)!, version: 1 };

function randomAction(state: State, pick: (below: number) => number, i: number): Action {
  const one = <T,>(list: readonly T[]) => list[pick(list.length)];
  const storyId = one(stories).id;
  // Sometimes an old version, which has to be refused.
  const version = versionOf(state, storyId) - (pick(8) === 0 ? 1 : 0);
  const id = one(people).id;
  const language = one(TRANSLATED);
  const translated = (translationOf(state, language, storyId)?.version ?? 1) - (pick(8) === 0 ? 1 : 0);
  const of = versionOf(state, storyId) - (pick(8) === 0 ? 1 : 0);
  const change = { path: ['cards', '1', 'left', 'label'], value: `लेबल ${i}` };
  const review = { type: 'reviewTranslation', language, storyId, version: translated } as const;
  const actions: (() => Action)[] = [
    ...Array.from({ length: 12 }, () => (): Action => ({ type: 'review', storyId, version, verdict: 'approve' })),
    () => ({ type: 'review', storyId, version, verdict: 'changes', comment: `Please change ${i}` }),
    () => ({ type: 'comment', storyId, part: '1', text: `Comment ${i}`, must: pick(2) === 0 }),
    () => ({ type: 'notes', storyId, version, notes: [{ kind: 'review', part: 'story', text: `Good ${i}` }, { kind: 'correction', part: '1', text: `Wrong ${i}` }].slice(pick(3)) as Note[] }),
    () => ({ type: 'feedback', answers: pick(3) ? { idea: `Idea ${i}`, worry: 'None' } : {} }),
    () => ({ type: 'solve', id: `c${pick(6)}`, done: pick(2) === 0 }),
    () => ({ type: 'edit', storyId, version, changes: [{ path: ['cards', '1', 'left', 'label'], value: `Label ${i} ₹` }] }),
    () => ({ type: 'addTranslations', language, translations: { [storyId]: { ...texts(storyId), of: pick(4) || 1 } } }),
    () => ({ type: 'translate', language, storyId, version: translated, of, changes: pick(2) ? [change] : [] }),
    () => ({ type: 'translate', language, storyId, version: translated, of, changes: [] }),
    ...Array.from({ length: 4 }, () => (): Action => ({ ...review, verdict: 'approve' })),
    () => ({ ...review, verdict: 'changes', comment: `Not natural ${i}` }),
    () => ({ type: 'record', storyIds: pick(2) ? [storyId] : state.stories.filter((s) => statusOf(state, s) === 'record').map((s) => s.id) }),
    () => ({ type: 'record', storyIds: [storyId] }),
    () => ({ type: 'heard', storyId, recordedAt: pick(6) ? (state.recordings[storyId]?.at ?? '') : 'old' }),
    () => ({ type: 'heard', storyId, recordedAt: state.recordings[storyId]?.at ?? '' }),
    () => ({ type: 'release' }),
    () => ({ type: 'release' }),
    () => (pick(3) ? { type: 'release' } : { type: 'withdraw', storyId }),
    () => ({ type: 'settings', settings: { under18: 1 + pick(2), adults: 1 + pick(2), waitForAudio: pick(2) === 0 } }),
    () => ({ type: 'closePerson', id, closed: pick(3) === 0 }),
    () => ({ type: 'removePerson', id }),
    () => ({ type: 'addPerson', person: { ...one(people), closed: undefined } }),
    ...Array.from({ length: 4 }, () => (): Action => ({ type: 'played', storyId })),
    ...Array.from({ length: 3 }, () => (): Action => ({ type: 'vote', id: pick(2) ? one(state.stories).id : `i${1 + pick(5)}`, on: pick(3) > 0 })),
    () => ({ type: 'idea', text: `Idea ${i}` }),
    () => ({ type: 'choices', choices: { listed: pick(2) === 0, credit: pick(2) === 0 } }),
    () => ({ type: 'fee', talk: pick(2) === 0 }),
    () => ({ type: 'thank', to: id, text: `Thanks ${i}` }),
    () => ({ type: 'limits', limits: { vote: 1 + pick(2), write: 1 + pick(2) } }),
    () => ({ type: 'ownField' }),
    () => ({ type: 'sendStory', story: { ...one(stories), id: `written-${pick(5)}` } }),
    () => ({ type: 'link', id }),
    () => ({ type: 'addStories', stories: [one(stories)] }),
  ];
  return one(actions)();
}

const covered = new Set<string>();

it.skipIf(!php).each([1, 2, 3, 4, 5, 6, 7, 8])('the server and the pages follow the same rules, round %i', (seed) => {
  const pick = numbers(seed);
  const at = (i: number) => new Date(Date.UTC(2027, 0, 1) + i * 1000).toISOString();
  const steps: { me: string; action: Action; at: string }[] = [
    ...people.map((person) => ({ me: SITE.id, action: { type: 'addPerson', person } as Action })),
    { me: 'a', action: { type: 'addStories', stories: stories.slice(0, 2) } as Action },
    { me: 'a', action: { type: 'addStories', stories: stories.slice(2) } as Action },
  ].map((s, i) => ({ ...s, at: at(i) }));
  let state = EMPTY;
  const allowed: boolean[] = [];
  const checks: unknown[] = [];
  for (let i = 0; i < 1500; i++) {
    if (!steps[i]) steps.push({ me: pick(20) === 0 ? SITE.id : pick(2) ? 'a' : people[pick(people.length)].id, action: randomAction(state, pick, i), at: at(i) });
    const { me, action, at: time } = steps[i];
    const next = reduce(state, action, state.people.find((p) => p.id === me) ?? SITE, time);
    allowed.push(next !== state);
    state = next;
    checks.push({
      status: state.stories.map((s) => statusOf(state, s)),
      send: toSend(state).map((s) => s.id),
      translations: TRANSLATED.map((l) => state.stories.map((s) => translationStatus(state, l, s.id))),
      sendTranslations: translationsToSend(state),
    });
  }
  steps.forEach((s, i) => allowed[i] && covered.add(s.action.type));

  const run = spawnSync('php', [join(import.meta.dirname, 'parity.php')], {
    input: JSON.stringify({ state: EMPTY, steps }),
    encoding: 'utf8',
    maxBuffer: 1e8,
  });
  expect(run.stderr).toBe('');
  const server = JSON.parse(run.stdout);
  expect(server.allowed).toEqual(allowed);
  expect(plain(server.checks)).toEqual(plain(checks));
  expect(plain(server.state)).toEqual(plain(state));
  // The pages work with steps that have no texts, and have to come to the same state.
  const light = replay(EMPTY, steps.map((s, i) => ({ id: i, at: s.at, by: s.me, action: server.light[i] })));
  expect(withoutTexts(light)).toEqual(withoutTexts(state));
  expect(server.clips.map((c: string[]) => c.sort())).toEqual(state.stories.map((s) => clipsOf(s).map((c) => c.id).sort()));
});

it.skipIf(!php)('has tried every step in those rounds', () => {
  expect([...covered].sort()).toEqual(
    ['addPerson', 'addStories', 'addTranslations', 'choices', 'closePerson', 'comment', 'edit', 'fee', 'feedback', 'heard', 'idea', 'limits', 'link', 'notes', 'ownField', 'played', 'record', 'release', 'removePerson', 'review', 'reviewTranslation', 'sendStory', 'settings', 'solve', 'thank', 'translate', 'vote', 'withdraw'],
  );
});
