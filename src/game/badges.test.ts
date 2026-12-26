import { describe, expect, it } from 'vitest';
import habits from '../content/habits.json';
import { AGE_SETS, PROBLEMS, type AgeSet, type Problem } from '../content/problems';
import { earnedBadges, HABITS, type Habit } from './badges';
import { follow, type Side } from './story';

const SHOWN = habits as Record<string, Record<string, Partial<Record<Side, Habit[]>>>>;
const ofAge = (age: AgeSet) => PROBLEMS.filter((p) => p.ageSet === age);

/** Plays a story by choosing a side on each card. A card with a pause gets the same side twice. */
function play(problem: Problem, choose: (cardId: string) => Side): Side[] {
  const swipes: Side[] = [];
  for (let at = follow(problem, swipes); at.card; at = follow(problem, swipes)) swipes.push(at.first ?? choose(at.card.id));
  return swipes;
}
const stories = (played: [Problem, Side[]][]) => Object.fromEntries(played.map(([p, lastSwipes]) => [p.id, { lastSwipes }]));
/** Takes every chance for a habit, or passes every one. */
const towards = (p: Problem, habit: Habit, take = true) =>
  play(p, (cardId) => ((SHOWN[p.id]?.[cardId]?.left?.includes(habit) ?? false) === take ? 'left' : 'right'));
/** The stories in which this way of playing meets the habit, whether it is taken or passed. */
const withChance = (age: AgeSet, habit: Habit) =>
  ofAge(age).filter((p) =>
    [true, false].every((take) =>
      follow(p, towards(p, habit, take)).steps.some(({ cardId }) => {
        const { left = [], right = [] } = SHOWN[p.id]?.[cardId] ?? {};
        return left.includes(habit) !== right.includes(habit);
      }),
    ),
  );

it('only names cards that exist, and known habits', () => {
  for (const [id, cards] of Object.entries(SHOWN)) {
    const problem = PROBLEMS.find((p) => p.id === id);
    expect(problem, id).toBeDefined();
    for (const [cardId, sides] of Object.entries(cards)) {
      expect(problem!.cards[cardId], `${id} ${cardId}`).toBeDefined();
      for (const habit of Object.values(sides).flat()) expect(HABITS).toContain(habit);
    }
  }
});

const listener = withChance('41-75', 'listener');
const took = (p: Problem) => [p, towards(p, 'listener')] as [Problem, Side[]];
const passed = (p: Problem) => [p, towards(p, 'listener', false)] as [Problem, Side[]];
const rank = (played: [Problem, Side[]][]) => earnedBadges(stories(played)).find((b) => b.habit === 'listener')?.rank ?? 0;

it('gives a badge for the second story, not the first', () => {
  const [one, two] = listener;
  expect(rank([took(one)])).toBe(0);
  expect(rank([took(one), took(two)])).toBe(1);
});

it('needs the habit in three quarters of the stories, and never takes a badge back', () => {
  const [one, two, three, four] = listener;
  expect(rank([passed(one), took(two), took(three)])).toBe(0);
  expect(rank([passed(one), took(two), took(three), took(four)])).toBe(1);
  expect(rank([took(one), took(two), passed(three)])).toBe(1);
});

it('counts what was chosen the first time', () => {
  const [one, two] = listener;
  const again = {
    [one.id]: { firstSwipes: passed(one)[1], lastSwipes: took(one)[1] },
    [two.id]: { firstSwipes: passed(two)[1], lastSwipes: took(two)[1] },
  };
  expect(earnedBadges(again).map((b) => b.habit)).not.toContain('listener');
});

it('quotes the choices that earned the badge, the newest first', () => {
  const [one, two, three] = listener;
  const { moments, others } = earnedBadges(stories([took(one), took(two), passed(three)])).find((b) => b.habit === 'listener')!;
  expect(moments.map((m) => m.storyId)).toEqual([two.id, one.id]);
  for (const { storyId, cardId, side } of moments) expect(SHOWN[storyId][cardId][side]).toContain('listener');
  expect(others.map((m) => m.storyId)).toEqual([three.id]);
});

describe.each(AGE_SETS)('%s', (age) => {
  /** The same swipes every time, so the test can't fail by chance. */
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const share = (choose: (p: Problem, cardId: string, habit: Habit) => Side, habit: Habit, atRank: number) => {
    const ROUNDS = 300;
    let earned = 0;
    for (let i = 0; i < ROUNDS; i++) {
      const played = ofAge(age).map((p) => [p, play(p, (cardId) => choose(p, cardId, habit))] as [Problem, Side[]]);
      if (earnedBadges(stories(played)).some((b) => b.habit === habit && b.rank >= atRank)) earned++;
    }
    return earned / ROUNDS;
  };
  const anySide = (): Side => (random() < 0.5 ? 'left' : 'right');

  it.each(HABITS)('%s is there for someone who does it, and rarely for random swipes', (habit) => {
    const always = (p: Problem, cardId: string): Side => {
      const { left, right } = SHOWN[p.id]?.[cardId] ?? {};
      return left?.includes(habit) ? 'left' : right?.includes(habit) ? 'right' : anySide();
    };
    expect(share(always, habit, 1)).toBeGreaterThan(0.3);
    expect(share(anySide, habit, 1)).toBeLessThan(0.5);
    expect(share(anySide, habit, 2)).toBeLessThan(0.15);
  });
});
