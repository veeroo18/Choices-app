import type { Problem } from '../content/problems';
import habits from '../content/habits.json';
import { storyById } from '../content/subjects';
import { follow, type Side } from './story';

/** Five things worth doing for real. Each badge stands for one, and is named after someone known for it. */
export const HABITS = ['detective', 'accountant', 'listener', 'speaker', 'teamBuilder'] as const;
export type Habit = (typeof HABITS)[number];

/** Which choices show a habit, by story, card and side. Only choices whose words show it are listed. */
const SHOWN = habits as Record<string, Record<string, Partial<Record<Side, string[]>>> | undefined>;

/** Different stories needed for a badge, and for its second and third rank. */
export const RANKS = [2, 5, 10];
/** The part of the stories with a chance for a habit in which the player has to take it. */
const SHARE = 3 / 4;

/** A choice the player made, to quote it. */
export interface Moment {
  storyId: string;
  cardId: string;
  side: Side;
}

export interface EarnedBadge {
  habit: Habit;
  /** 1 to 3. */
  rank: number;
  /** One moment from each story that counts, the newest first. */
  moments: Moment[];
  /** The same from the stories in which the player also chose something else. */
  others: Moment[];
}

interface Played {
  /** The swipes of the first time. Someone who plays again knows how it ends. */
  firstSwipes?: Side[];
  lastSwipes: Side[];
}

/** What the player did at each chance a story gave for a habit. */
function chances(problem: Problem, swipes: Side[], habit: Habit) {
  const taken: Moment[] = [];
  const passed: Moment[] = [];
  for (const { cardId, side } of follow(problem, swipes).steps) {
    const shown = SHOWN[problem.id]?.[cardId];
    const other = side === 'left' ? 'right' : 'left';
    const did = Boolean(shown?.[side]?.includes(habit));
    // Where both sides show it, there was nothing to choose.
    if (did === Boolean(shown?.[other]?.includes(habit))) continue;
    (did ? taken : passed).push({ storyId: problem.id, cardId, side });
  }
  return { taken, passed };
}

/**
 * Counted again from the stories, in the order they were first finished. A story counts when the
 * player kept to the habit at every chance in it, so swiping at random rarely earns a badge.
 * A rank that was reached is never lost.
 */
export function earnedBadges(stories: Record<string, Played>): EarnedBadge[] {
  return HABITS.flatMap((habit) => {
    const moments: Moment[] = [];
    const others: Moment[] = [];
    let offered = 0;
    let rank = 0;
    for (const [id, { firstSwipes, lastSwipes }] of Object.entries(stories)) {
      const problem = storyById(id);
      if (!problem) continue;
      const { taken, passed } = chances(problem, firstSwipes ?? lastSwipes, habit);
      if (!taken.length && !passed.length) continue;
      offered++;
      if (passed.length) others.unshift(passed.at(-1)!);
      else moments.unshift(taken.at(-1)!);
      if (moments.length >= offered * SHARE) rank = Math.max(rank, RANKS.filter((n) => moments.length >= n).length);
    }
    return rank ? [{ habit, rank, moments, others }] : [];
  }).sort((a, b) => b.rank - a.rank || b.moments.length - a.moments.length);
}
