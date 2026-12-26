import type { AgeSet, Subject } from '../../src/content/problems';
import type { Kind } from '../../src/sharing/feedback';
import type { AppAnswers, NoteKind, Role, Status, TranslationStatus } from './rules';

export const AGE: Record<AgeSet, string> = {
  '8-12': 'Ages 8 to 12',
  '13-17': 'Ages 13 to 17',
  '18-40': 'Ages 18 to 40',
  '41-75': 'Ages 41 to 75',
};

export const SUBJECT: Record<Subject, string> = {
  'cyber-security': 'Cyber security',
  finances: 'Finances',
  relations: 'Relations',
};

export const ROLE: Record<Role, string> = {
  admin: 'Admin',
  'child-psychologist': 'Child psychologist',
  psychologist: 'Psychologist',
  counsellor: 'Counsellor',
  'finance-consultant': 'Finance consultant',
  'cyber-expert': 'Cyber security expert',
  'health-expert': 'Health expert',
  'language-checker': 'Language checker',
};

export const STATUS: Record<Status, string> = {
  review: 'Waiting for review',
  changes: 'Waiting for changes',
  record: 'Approved, needs a recording',
  listen: 'Approved, needs a listen',
  ready: 'Approved',
};

export const TRANSLATION_STATUS: Record<TranslationStatus, string> = {
  missing: 'Not translated',
  old: 'English has changed',
  review: 'Needs a check',
  changes: 'Changes asked',
  ready: 'Approved',
};

export const NOTE: Record<NoteKind, string> = { review: 'Review', suggestion: 'Suggestion', correction: 'Correction' };

/** What a player can tap below the conclusion of a story. */
export const KIND: Record<Kind, string> = { real: 'Felt real', confusing: 'Confusing', wrong: 'Something is wrong' };

export const APP_QUESTION: Record<keyof AppAnswers, string> = {
  idea: 'What do you think of the idea of the app?',
  good: 'What works well?',
  worry: 'What worries you, or could harm someone?',
  change: 'What would you change or add?',
};

export const partName = (part: string) =>
  part === 'opening'
    ? 'Opening'
    : part === 'takeaway'
      ? 'Takeaway'
      : part === 'story'
        ? 'Whole story'
        : part.startsWith('ending-')
          ? `Ending ${part.slice(7)}`
          : `Card ${part}`;

export const when = (at: string) =>
  new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** A day without a time, such as 2026-12-26. */
export const day = (date: string) =>
  new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
