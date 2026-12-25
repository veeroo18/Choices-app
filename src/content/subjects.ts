import { PROBLEMS, type AgeSet, type Problem } from './problems';
import { typeset } from './typography';

const STORIES: Problem[] = JSON.parse(JSON.stringify(PROBLEMS), (key, value) =>
  typeof value === 'string' && key !== 'url' && key !== 'id' ? typeset(value) : value,
);

/** Every subject of the plan. One without stories for an age set is shown as coming soon. */
export const ALL_SUBJECTS = [
  'cyber-security',
  'finances',
  'relations',
  'mind-wellness',
  'brain-development',
  'physical-health',
  'social-communication',
] as const;
export type SubjectId = (typeof ALL_SUBJECTS)[number];

/** Included for everyone, next to the subjects the player picks. */
export const INCLUDED_SUBJECT: SubjectId = 'cyber-security';
export const FREE_PICKS = 2;

/** The stories of one subject in play order: the first is for week 1, the second for week 2. */
export function storiesOf(ageSet: AgeSet, subject: SubjectId): Problem[] {
  return STORIES.filter((p) => p.ageSet === ageSet && p.subject === subject);
}

export const isOpen = (ageSet: AgeSet, subject: SubjectId) => storiesOf(ageSet, subject).length > 0;

export function pickableSubjects(ageSet: AgeSet): SubjectId[] {
  return ALL_SUBJECTS.filter((s) => s !== INCLUDED_SUBJECT && isOpen(ageSet, s));
}

/** How many subjects the player has to pick, which is fewer than two only if fewer have stories. */
export const picksNeeded = (ageSet: AgeSet) => Math.min(FREE_PICKS, pickableSubjects(ageSet).length);

const byId = new Map(STORIES.map((p) => [p.id, p]));
export const storyById = (id: string) => byId.get(id);
