export const AGE_GROUPS = ['8-16', '17-40', '41-75'] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];

export type Side = 'left' | 'right';

export interface Option {
  label: string;
  /** What the player reads after choosing. */
  feedback: string;
  /** Both options of a scenario may be smart. */
  smart: boolean;
}

/** One real-life situation, shown as a card with an answer on each side. */
export interface Scenario {
  /** Saved with the player's answers, so never reuse or rename one. */
  id: string;
  ageGroup: AgeGroup;
  topic: string;
  situation: string;
  left: Option;
  right: Option;
}
