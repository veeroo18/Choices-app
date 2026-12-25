import { describe, expect, it } from 'vitest';
import { deviceLanguage, type Translated } from './languages';
import { HELPLINES, PROBLEMS, type Problem } from './problems';
import * as en from './strings';
import { hi } from './strings.hi';
import { mr } from './strings.mr';
import { applyRelease, storyById, storyIn } from './subjects';
import { fits, TRANSLATIONS } from './translations';

const STRINGS = { mr, hi };
const languages: Translated[] = ['mr', 'hi'];

/** The first story of each subject and age. */
const firstWeek = PROBLEMS.filter((p) => PROBLEMS.find((q) => q.ageSet === p.ageSet && q.subject === p.subject) === p);

const textsOf = (p: Problem) => [
  p.title,
  p.opening,
  ...Object.values(p.cards).flatMap((c) => [c.text, c.pause ?? '', c.left.label, c.left.result, c.right.label, c.right.result]),
  ...Object.values(p.endings).flatMap((e) => [e.title, e.text]),
  p.takeaway,
];
/** Amounts, helplines and other things that must stay the same in every language. */
const facts = (text: string) =>
  (text.match(/₹\d[\d,]*\d|\b(?:1930|1098|UPI|OTP|SMS|WhatsApp)\b|cybercrime\.gov\.in/g) ?? []).sort();

describe.each(languages)('%s', (language) => {
  it('has the stories of the first week, and each one fits its English story', () => {
    expect(Object.keys(TRANSLATIONS[language]!).sort()).toEqual(firstWeek.map((p) => p.id).sort());
    for (const p of firstWeek) expect(fits(p, TRANSLATIONS[language]![p.id]), p.id).toBe(true);
  });

  it.each(firstWeek.map((p) => p.id))('%s keeps the facts, and fits its place on the screen', (id) => {
    const original = storyById(id)!;
    const story = storyIn(original, language)!;
    const texts = textsOf(story);
    textsOf(original).forEach((text, i) => {
      expect(new Set(facts(texts[i])), texts[i]).toEqual(new Set(facts(text)));
      expect(Boolean(texts[i])).toBe(Boolean(text));
      if (text) expect(texts[i]).toMatch(/\p{Script=Devanagari}/u);
    });
    const fit = (max: number, list: string[]) => list.forEach((t) => expect(t.length, t).toBeLessThanOrEqual(max));
    const cards = Object.values(story.cards);
    const choices = cards.flatMap((c) => [c.left, c.right]);
    fit(175, [story.opening]);
    fit(160, cards.map((c) => c.text));
    fit(80, [story.takeaway, ...cards.map((c) => c.pause ?? '')]);
    fit(28, choices.map((c) => c.label));
    fit(116, choices.map((c) => c.result));
    fit(26, Object.values(story.endings).map((e) => e.title));
    fit(210, Object.values(story.endings).map((e) => e.text));
  });

  it('keeps the numbers of the helplines out of reach, and their address right', () => {
    for (const line of ['cyber-fraud', 'child'] as const)
      expect(facts(STRINGS[language].helplines[line])).toEqual(facts(HELPLINES[line].text));
  });

  it('has every interface text', () => {
    const check = (original: unknown, translated: unknown, path: string) => {
      expect(typeof translated, path).toBe(typeof original);
      if (typeof original === 'string' && original) expect(translated, path).toBeTruthy();
      if (typeof original === 'object')
        for (const [key, value] of Object.entries(original!)) check(value, (translated as Record<string, unknown>)[key], `${path}.${key}`);
    };
    const { byAge, skills, badges, helplines, strings } = en;
    check({ byAge, skills, badges, helplines, strings }, STRINGS[language], language);
  });
});

it('starts in the language of the device, or in English', () => {
  expect(deviceLanguage(['mr-IN', 'en-IN'])).toBe('mr');
  expect(deviceLanguage(['gu-IN', 'hi', 'en'])).toBe('hi');
  expect(deviceLanguage(['ta-IN'])).toBe('en');
});

it('changes only the words of a story', () => {
  const story = storyById(firstWeek[0].id)!;
  const bare = (p: Problem) => JSON.stringify(p, (key, value) => (typeof value === 'string' && !['id', 'next', 'skill', 'url'].includes(key) ? '' : value));
  expect(bare(storyIn(story, 'mr')!)).toBe(bare({ ...story, source: story.source }));
});

it('falls back to English when there is no translation, or the English story has changed since', () => {
  const [first, second, third] = firstWeek;
  expect(storyIn(PROBLEMS.find((p) => !firstWeek.includes(p))!, 'mr')).toBeUndefined();

  const edited = (p: Problem) => ({ ...p, title: 'Edited', version: 2 });
  const translation = TRANSLATIONS.hi![second.id];
  applyRelease({
    stories: [edited(first), edited(second), third],
    withdrawn: [],
    translations: {
      hi: {
        [second.id]: { ...translation, of: 2, title: 'नया' },
        [third.id]: { ...TRANSLATIONS.hi![third.id], cards: {} },
      },
    },
  });
  expect(storyIn(storyById(first.id)!, 'hi')).toBeUndefined();
  expect(storyIn(storyById(second.id)!, 'hi')?.title).toBe('नया');
  expect(storyIn(storyById(second.id)!, 'mr')).toBeUndefined();
  // A broken translation in a release leaves the one the app came with.
  expect(storyIn(storyById(third.id)!, 'hi')?.title).toBe(TRANSLATIONS.hi![third.id].title);
});
