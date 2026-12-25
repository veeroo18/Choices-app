import { describe, expect, it } from 'vitest';
import {
  AGE_SETS,
  FIRST_CARD,
  HELPLINES,
  MAX_SWIPES,
  PROBLEMS,
  SKILLS,
  SUBJECTS,
  type Problem,
} from './problems';

/** Follows every path through a problem and returns the cards of each one, and its ending. */
function paths(problem: Problem, id = FIRST_CARD, seen: string[] = []): { cards: string[]; ending: string }[] {
  if (id in problem.endings) return [{ cards: seen, ending: id }];
  const card = problem.cards[id];
  if (!card) throw new Error(`${problem.id}: "${id}" is not a card or an ending`);
  if (seen.includes(id)) throw new Error(`${problem.id}: card "${id}" comes back on the same path`);
  return [card.left, card.right].flatMap((choice) => paths(problem, choice.next, [...seen, id]));
}

it('has unique ids', () => {
  expect(new Set(PROBLEMS.map((p) => p.id)).size).toBe(PROBLEMS.length);
});

it('has four weeks of every subject for every age set', () => {
  for (const ageSet of AGE_SETS)
    for (const subject of SUBJECTS)
      expect(
        PROBLEMS.filter((p) => p.ageSet === ageSet && p.subject === subject).length,
        `${ageSet} ${subject}`,
      ).toBeGreaterThanOrEqual(4);
});

describe.each(PROBLEMS)('$id', (problem) => {
  const all = paths(problem);

  it('reaches an ending within five swipes on every path, with one pause before the last', () => {
    for (const { cards } of all) {
      const pauses = cards.map((id) => Boolean(problem.cards[id].pause));
      expect(cards.length + pauses.filter(Boolean).length).toBeLessThanOrEqual(MAX_SWIPES);
      expect(pauses.indexOf(true)).toBe(cards.length - 1);
    }
  });

  it('uses every card and every ending', () => {
    expect(new Set(all.flatMap((p) => p.cards))).toEqual(new Set(Object.keys(problem.cards)));
    expect(new Set(all.map((p) => p.ending))).toEqual(new Set(Object.keys(problem.endings)));
  });

  it('has complete text that fits its place on the screen', () => {
    const cards = Object.values(problem.cards);
    const choices = cards.flatMap((c) => [c.left, c.right]);
    const endings = Object.values(problem.endings);
    const fits = (max: number, texts: string[]) => {
      for (const text of texts) {
        expect(text.trim()).toBeTruthy();
        expect(text.length, text).toBeLessThanOrEqual(max);
      }
    };
    fits(175, [problem.opening]);
    fits(160, cards.map((c) => c.text));
    fits(28, choices.map((c) => c.label));
    fits(80, cards.flatMap((c) => c.pause ?? []));
    fits(116, choices.map((c) => c.result));
    fits(26, endings.map((e) => e.title));
    fits(210, endings.map((e) => e.text));
    fits(80, [problem.takeaway]);
    for (const card of cards) expect(SKILLS).toContain(card.skill);
  });

  it('names a source, a helpline and the safer choices when it is about cyber security', () => {
    if (problem.subject !== 'cyber-security') return;
    expect(problem.source?.url).toMatch(/^https:\/\//);
    expect(problem.help?.length).toBeGreaterThan(0);
    for (const line of problem.help ?? []) expect(HELPLINES).toHaveProperty(line);
    expect(Object.values(problem.cards).some((c) => c.left.safer || c.right.safer)).toBe(true);
  });
});
