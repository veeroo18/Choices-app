import ages8to12 from './problems/8-12.json';
import ages13to16 from './problems/13-16.json';
import ages17to40 from './problems/17-40.json';
import ages41to75 from './problems/41-75.json';

export const AGE_SETS = ['8-12', '13-16', '17-40', '41-75'] as const;
export type AgeSet = (typeof AGE_SETS)[number];

export const SUBJECTS = ['cyber-security', 'finances', 'relations'] as const;
export type Subject = (typeof SUBJECTS)[number];

export const SKILLS = ['notice', 'widen', 'weigh', 'check'] as const;
export type Skill = (typeof SKILLS)[number];

/** Every problem starts at the card with this id. */
export const FIRST_CARD = '1';
export const MAX_SWIPES = 5;

export interface Choice {
  label: string;
  /** What this choice led to. Shown only after the ending, never straight after the swipe. */
  result: string;
  /** The id of the next card, or of an ending. */
  next: string;
  /** Set where one choice is clearly the safer one, which the ending must say. */
  safer?: true;
}

export interface Card {
  skill: Skill;
  text: string;
  left: Choice;
  right: Choice;
  /**
   * The question shown after the first swipe on this card. The player then swipes the same card
   * again, and only that second swipe counts as the answer. It uses one of the five swipes.
   */
  pause?: string;
}

/** One weekly story. Its branches join up again, so it needs few cards for up to five swipes. */
export interface Problem {
  /** Will be saved with the player's progress, so never reuse or rename one. */
  id: string;
  ageSet: AgeSet;
  subject: Subject;
  title: string;
  opening: string;
  cards: Record<string, Card>;
  endings: Record<string, { title: string; text: string }>;
  takeaway: string;
  /** Where the facts in the story come from. */
  source?: { title: string; url: string };
}

export const PROBLEMS = [
  ...ages8to12,
  ...ages13to16,
  ...ages17to40,
  ...ages41to75,
] as unknown as Problem[];
