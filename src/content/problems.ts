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

/** Official Indian helplines, checked on 25 December 2026. Check them again before each release. */
export const HELPLINES = {
  'cyber-fraud': {
    phone: '1930',
    text: 'If money was taken online, call the national cyber crime helpline or report it at cybercrime.gov.in. Call as soon as you can.',
    source: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2290377',
  },
  child: {
    phone: '1098',
    text: 'Children can call the child helpline for free, day or night.',
    source: 'https://pib.gov.in/PressReleasePage.aspx?PRID=1942873',
  },
} as const;
export type Helpline = keyof typeof HELPLINES;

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
  /** Shown after the ending. */
  help?: Helpline[];
  /** Set for themes such as borrowing. Don't show these to a 17-year-old in the 17-40 set. */
  adultsOnly?: true;
}

/** Within an age set, the problems of one subject are in play order: week 1 first. */
export const PROBLEMS = [
  ...ages8to12,
  ...ages13to16,
  ...ages17to40,
  ...ages41to75,
] as unknown as Problem[];
