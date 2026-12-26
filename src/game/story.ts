import { FIRST_CARD, type Card, type Choice, type Problem } from '../content/problems';

export type Side = 'left' | 'right';

export interface Step {
  cardId: string;
  side: Side;
  choice: Choice;
  /** What the player swiped before the pause, on a card that is swiped twice. */
  first?: Choice;
}

export interface Position {
  /** The decisions that count, in order. */
  steps: Step[];
  /** The card to decide on, or null once an ending is reached. */
  card: { id: string; card: Card } | null;
  /** The first thought on this card, when the player has made it and now decides again. */
  first: Side | null;
  ending: string | null;
}

/** Follows the swipes through a story. A card with a pause takes two swipes, and the second counts. */
export function follow(problem: Problem, swipes: Side[]): Position {
  const steps: Step[] = [];
  let id = FIRST_CARD;
  let first: Side | null = null;
  for (const side of swipes) {
    const card = problem.cards[id];
    if (!card) break;
    if (card.pause && !first) {
      first = side;
      continue;
    }
    steps.push({ cardId: id, side, choice: card[side], ...(first && { first: card[first] }) });
    first = null;
    id = card[side].next;
  }
  const card = problem.cards[id];
  return { steps, card: card ? { id, card } : null, first, ending: card ? null : id };
}

/** The most swipes that are still possible from a card. */
function swipesFrom(problem: Problem, id: string): number {
  const card = problem.cards[id];
  if (!card) return 0;
  const own = card.pause ? 2 : 1;
  return own + Math.max(swipesFrom(problem, card.left.next), swipesFrom(problem, card.right.next));
}

export function totalSwipes(problem: Problem, swipes: Side[]): number {
  const { card, first } = follow(problem, swipes);
  return swipes.length + (card ? swipesFrom(problem, card.id) - (first ? 1 : 0) : 0);
}

function endingsFrom(problem: Problem, id: string): string[] {
  const card = problem.cards[id];
  return card ? [...endingsFrom(problem, card.left.next), ...endingsFrom(problem, card.right.next)] : [id];
}

/**
 * Where to go back to for an ending the player has not seen: the swipes to keep, up to the
 * latest decision that can still lead to a new one. Null when there is nothing left to find.
 * Only for reviewers, who read every ending. Players start again from the beginning.
 */
export function swipesToNewEnding(problem: Problem, swipes: Side[], found: string[]): Side[] | null {
  for (let keep = swipes.length - 1; keep >= 0; keep--) {
    const kept = swipes.slice(0, keep);
    const { card, first } = follow(problem, kept);
    if (!card || first) continue;
    if (endingsFrom(problem, card.id).some((e) => !found.includes(e))) return kept;
  }
  return null;
}
