import { PROBLEMS, type AgeSet, type Problem } from './problems';
import { fits, translate, TRANSLATIONS, type Translations } from './translations';
import type { Language } from './languages';
import { typeset } from './typography';

const forScreen = <T>(texts: T): T =>
  JSON.parse(JSON.stringify(texts), (key, value) =>
    typeof value === 'string' && key !== 'url' && key !== 'id' ? typeset(value) : value,
  );

const byId = new Map(forScreen(PROBLEMS).map((p) => [p.id, p]));
let withdrawn = new Set<string>();
/** The newest first. */
let translations = [forScreen(TRANSLATIONS)];

/**
 * Adds released stories to the ones built into the app. A story with a known id replaces the
 * built-in one and keeps its week. Call this before the first render, because pages don't watch it.
 */
export function applyRelease(release: { stories: Problem[]; withdrawn: string[]; translations?: Translations }) {
  if (release.translations) translations = [forScreen(release.translations), ...translations];
  for (const story of forScreen(release.stories)) byId.set(story.id, story);
  withdrawn = new Set(release.withdrawn);
}

/** Taken out after a release. It keeps its week, so that the later stories don't move forward. */
export const isWithdrawn = (id: string) => withdrawn.has(id);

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
/** How many others a new player starts with. They can add or take off subjects at any time. */
const FIRST_PICKS = 2;

/** The stories of one subject in play order: the first is for week 1, the second for week 2. */
export function storiesOf(ageSet: AgeSet, subject: SubjectId): Problem[] {
  return [...byId.values()].filter((p) => p.ageSet === ageSet && p.subject === subject);
}

export const isOpen = (ageSet: AgeSet, subject: SubjectId) => storiesOf(ageSet, subject).length > 0;

export function pickableSubjects(ageSet: AgeSet): SubjectId[] {
  return ALL_SUBJECTS.filter((s) => s !== INCLUDED_SUBJECT && isOpen(ageSet, s));
}

/** What a new player starts with, so that the first story comes before any choice of subjects. */
export const firstPicks = (ageSet: AgeSet) => pickableSubjects(ageSet).slice(0, FIRST_PICKS);

export const storyById = (id: string) => byId.get(id);

/** The story in a language, or undefined when it has no translation, or one of an older text. */
export function storyIn(story: Problem, language: Language): Problem | undefined {
  if (language === 'en') return story;
  const translation = translations.map((t) => t[language]?.[story.id]).find((t) => fits(story, t));
  return translation && translate(story, translation);
}
