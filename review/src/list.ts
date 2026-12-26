import type { Translated } from '../../src/content/languages';
import { AGE_SETS, type AgeSet, type Problem, type Subject } from '../../src/content/problems';
import {
  approvals,
  isExpert,
  isUnder18,
  statusOf,
  textOf,
  translationOf,
  translationStatus,
  waitsFor,
  type Person,
  type State,
  type Status,
  type TranslationStatus,
} from './rules';
import { STATUS, SUBJECT, TRANSLATION_STATUS } from './words';

/** What the list of stories shows, and how it is written in the address. */

export type ListLanguage = 'en' | Translated;
export type View = 'you' | 'all';
export interface Filters {
  view: View;
  age: AgeSet | 'all';
  /** Statuses, and `NEW` or `REVIEWED`. */
  states: string[];
  subjects: Subject[];
  /** 1 for the first month, and 0 for the stories that reviewers wrote. */
  month: number | null;
  shown: number;
}

/** The stories that show at first, and that "Show more" adds. */
export const STEP = 20;
/** Player feedback that this person has not read. */
export const NEW = 'new';
export const REVIEWED = 'reviewed';
export const SUBJECTS = Object.keys(SUBJECT) as Subject[];

export const statesOf = (language: ListLanguage): string[] =>
  language === 'en' ? [...Object.keys(STATUS), NEW, REVIEWED] : [...Object.keys(TRANSLATION_STATUS), REVIEWED];

export const stateName = (language: ListLanguage, state: string): string =>
  state === NEW
    ? 'New player feedback'
    : state === REVIEWED
      ? 'Reviewed by you'
      : language === 'en'
        ? STATUS[state as Status]
        : TRANSLATION_STATUS[state as TranslationStatus];

/** What the admin has to do something about. Nobody has to record anything while releases don’t wait for it. */
export const needsAdmin = (state: State, status: Status) =>
  status === 'changes' || status === 'listen' || (status === 'record' && state.settings.waitForAudio);

export const listRoute = (language: ListLanguage) => (language === 'en' ? 'stories' : `language-${language}`);

export function addressOf(language: ListLanguage, filters: Partial<Filters>): string {
  const { view, age, states, subjects, month, shown } = filters;
  const query = new URLSearchParams();
  if (view) query.set('view', view);
  if (age) query.set('age', age);
  if (states?.length) query.set('state', states.join(' '));
  if (subjects?.length) query.set('subject', subjects.join(' '));
  if (typeof month === 'number') query.set('month', String(month));
  if (shown && shown > STEP) query.set('shown', String(shown));
  return `#${listRoute(language)}${query.size ? `?${query}` : ''}`;
}

/** Anything unknown is left out, because an address can be typed or old. What it does not say is taken from `usual`. */
export function filtersFrom(address: string, language: ListLanguage, usual: Pick<Filters, 'view' | 'age'>): Filters {
  const query = new URLSearchParams(address.split('?')[1] ?? '');
  const known = <T extends string>(key: string, all: readonly T[]) => {
    const asked = (query.get(key) ?? '').split(' ');
    return all.filter((one) => asked.includes(one));
  };
  const month = query.get('month');
  const shown = Number(query.get('shown'));
  const [age] = known('age', ['all', ...AGE_SETS] as const);
  const [view] = known('view', ['you', 'all'] as const);
  return {
    view: view ?? usual.view,
    age: age ?? usual.age,
    states: known('state', statesOf(language)),
    subjects: known('subject', SUBJECTS),
    month: month && /^\d{1,4}$/.test(month) ? Number(month) : null,
    shown: Number.isInteger(shown) && shown > STEP ? Math.min(shown, 1000) : STEP,
  };
}

export interface Row {
  story: Problem;
  title: string;
  status: Status | TranslationStatus;
  /** The same numbers as in `Filters`. */
  month: number;
  /** This person can do something about it now. */
  yours: boolean;
  /** Player feedback that this person has not read. */
  fresh: number;
  /** This person has reviewed it, in any version. */
  reviewed: boolean;
  /** For a story that waits for reviews. */
  approved?: { given: number; needed: number };
}

export function rowsOf(state: State, me: Person, language: ListLanguage, unread: Record<string, number>): Row[] {
  const months = new Map(state.months.flatMap((ids, i) => ids.map((id) => [id, i + 1] as const)));
  const own = language === 'en' ? state.reviews : state.translationReviews.filter((r) => r.language === language);
  const reviewed = new Set(own.filter((r) => r.by === me.id).map((r) => r.storyId));
  return state.stories.map((story): Row => {
    const { id } = story;
    const base = { story, month: months.get(id) ?? 0, reviewed: reviewed.has(id) };
    if (language !== 'en') {
      const status = translationStatus(state, language, id);
      const yours = me.role === 'admin' ? status === 'changes' || status === 'old' : status === 'review' || (status === 'old' && !isExpert(me));
      return { ...base, status, yours, fresh: 0, title: (translationOf(state, language, id) ?? textOf(state, story)).title };
    }
    const status = statusOf(state, story);
    return {
      ...base,
      status,
      title: textOf(state, story).title,
      yours: me.role === 'admin' ? needsAdmin(state, status) : waitsFor(state, story, me),
      fresh: unread[id] ?? 0,
      ...(status === 'review' && { approved: approvals(state, story) }),
    };
  });
}

/** `except` leaves one filter out, to count what each of its options would show. */
export const fits = (row: Row, f: Filters, except?: 'states' | 'subjects' | 'month') =>
  (f.view === 'all' || row.yours) &&
  (f.age === 'all' || row.story.ageSet === f.age) &&
  (except === 'states' || !f.states.length || f.states.some((s) => hasState(row, s))) &&
  (except === 'subjects' || !f.subjects.length || f.subjects.includes(row.story.subject)) &&
  (except === 'month' || f.month === null || row.month === f.month);

export const hasState = (row: Row, state: string) => 
  state === NEW ? row.fresh > 0 : state === REVIEWED ? row.reviewed : row.status === state;

/** For the person, what waits longest comes first. In the list of everything, the newest month does. */
export function found(rows: Row[], f: Filters): Row[] {
  // Stories that reviewers wrote belong to no month, and come last.
  const place = (r: Row) => (r.month === 0 ? Infinity : f.view === 'you' ? r.month : -r.month);
  return rows.filter((r) => fits(r, f)).sort((a, b) => (a.month === b.month ? 0 : place(a) - place(b)));
}

export const activeFilters = (f: Filters) => f.states.length + f.subjects.length + (f.month === null ? 0 : 1);

/** Child psychologists look after two of the four ages. The others are not limited by age. */
export const outsideAges = (me: Person, age: Filters['age']) =>
  me.role === 'child-psychologist' && age !== 'all' && !isUnder18({ ageSet: age } as Problem);

/** "Month 5, May 2027" once the first month is in the app. Before that nobody knows the calendar month. */
export function monthName(state: State, month: number): string {
  if (month === 0) return 'Written by reviewers';
  const first = state.releases[0]?.at;
  if (!first) return `Month ${month}`;
  const [year, number] = new Date(Date.parse(first) + 5.5 * 3_600_000).toISOString().split('-').map(Number);
  const day = new Date(Date.UTC(year, number - 1 + month - 1, 1));
  return `Month ${month}, ${day.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })}`;
}

/** The last age and language, so that the next visit starts there. */
const LAST = 'story-review-list';
interface Last {
  age: Filters['age'];
  language: ListLanguage;
}
export function lastUsed(): Partial<Last> {
  try {
    const { age, language } = JSON.parse(localStorage.getItem(LAST) ?? '{}') ?? {};
    return {
      ...((age === 'all' || AGE_SETS.includes(age)) && { age }),
      ...((language === 'en' || language === 'mr' || language === 'hi') && { language }),
    };
  } catch {
    return {};
  }
}
export function keepLast(last: Last) {
  try {
    localStorage.setItem(LAST, JSON.stringify(last));
  } catch {
    // Storage can be blocked. The list then starts with all ages.
  }
}

/** Where someone left the list, for the way back and for the next story. It stays the same while they review. */
export interface Place {
  address: string;
  language: ListLanguage;
  order: string[];
  opened: string;
  top: number;
}
let place: Place | null = null;
export const leaveList = (from: Place) => void (place = from);
export const placeInList = () => place;

/** The first month with a story that has not gone to the app, counted from 1. */
export function monthToPrepare(state: State): number | null {
  const at = state.months.findIndex((ids) => ids.some((id) => !(id in state.live) && !(id in state.withdrawn)));
  return at < 0 ? null : at + 1;
}

/** To the list as it was, or to a fresh one for someone who came by a link. */
export const backToList = (language: ListLanguage) => (place?.language === language ? place.address : `#${listRoute(language)}`);

/** The stories beside this one in the list as it was when it was left. Empty for someone who came by a link. */
export function neighbours(id: string, language: ListLanguage) {
  const order = place?.language === language ? place.order : [];
  const i = order.indexOf(id);
  return i < 0 ? { at: 0, of: 0 } : { before: order[i - 1] as string | undefined, after: order[i + 1] as string | undefined, at: i + 1, of: order.length };
}

/** The next story that still waits: further down in the list first, and then from its start. */
export function nextWaiting(id: string, language: ListLanguage, waits: (id: string) => boolean): string | undefined {
  const order = place?.language === language ? place.order : [];
  const i = order.indexOf(id);
  return [...order.slice(i + 1), ...order.slice(0, Math.max(i, 0))].find(waits);
}

/** The list opens at this story when someone goes back to it. */
export function stepTo(id: string) {
  if (place) place = { ...place, opened: id };
}
