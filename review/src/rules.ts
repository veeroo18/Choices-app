import type { Translated } from '../../src/content/languages';
import type { Card, Problem, Subject } from '../../src/content/problems';
import type { Translation } from '../../src/content/translations';

/** A language checker approves translations, and never whether a story is right for its age. */
export type Role =
  | 'admin'
  | 'child-psychologist'
  | 'psychologist'
  | 'counsellor'
  | 'finance-consultant'
  | 'cyber-expert'
  | 'health-expert'
  | 'language-checker';

export interface Person {
  id: string;
  name: string;
  role: Role;
  /** Can no longer log in. Earlier reviews by this person still count. */
  closed?: boolean;
}

export interface Review {
  storyId: string;
  /** The exact version that was read. A review never moves to a later version. */
  version: number;
  by: string;
  verdict: 'approve' | 'changes';
  at: string;
}

export interface Comment {
  id: string;
  storyId: string;
  version: number;
  /** "opening", a card id, an ending id, "takeaway", or "story" for the whole of it. */
  part: string;
  text: string;
  /** Has to be solved before this reviewer approves. */
  must: boolean;
  /** Set for a note that was written after playing the story. */
  kind?: NoteKind;
  by: string;
  at: string;
  done?: boolean;
  /** When someone else first solved it. It stays, so that opening the note again takes nothing from its writer. */
  usedAt?: string;
}

export type NoteKind = 'review' | 'suggestion' | 'correction';

export interface Note {
  kind: NoteKind;
  part: string;
  text: string;
}

/** The questions about the app as a whole. An answer that was left empty is not there. */
export const APP_QUESTIONS = ['idea', 'good', 'worry', 'change'] as const;
export type AppAnswers = Partial<Record<(typeof APP_QUESTIONS)[number], string>>;

export interface AppFeedback {
  by: string;
  at: string;
  answers: AppAnswers;
}

export interface Recording {
  version: number;
  at: string;
  /** Who listened to all of it and found it good. */
  heardBy?: string;
}

/** The words of a story in another language. The first one is version 1. */
export type Texts = Omit<Translation, 'version'>;

export interface TranslationReview {
  language: Translated;
  storyId: string;
  version: number;
  by: string;
  verdict: Review['verdict'];
  /** What has to change. */
  comment?: string;
  at: string;
}

export const TRANSLATED = ['mr', 'hi'] as const satisfies readonly Translated[];
export const LANGUAGE: Record<Translated, string> = { mr: 'Marathi', hi: 'Hindi' };
type ByLanguage<T> = Partial<Record<Translated, Record<string, T>>>;

/** What a reviewer decides about their own page. */
export interface Choices {
  /** On the page with all reviewers. */
  listed: boolean;
  /** Named in the app on the stories they approved. */
  credit: boolean;
}

/** The reviewed stories in the app that open voting and story writing. */
export interface Limits {
  vote: number;
  write: number;
}

export interface Entry {
  at: string;
  by: string;
  text: string;
  storyId?: string;
}

export interface Settings {
  /** Approvals a story needs, for players under 18 and for adults. */
  under18: number;
  adults: number;
  waitForAudio: boolean;
}

export interface State {
  people: Person[];
  /** Every story as it was first added, in play order within an age group and subject. */
  stories: Problem[];
  /** The ids of the stories that were added together. A month goes to the app as a whole. */
  months: string[][];
  /** Every text a story has had after the first one, oldest first. Versions are never changed. */
  edits: Record<string, Problem[]>;
  reviews: Review[];
  comments: Comment[];
  /** What people think of the app itself. */
  feedback: AppFeedback[];
  /** Every version of each translation, oldest first. */
  translations: ByLanguage<Texts[]>;
  translationReviews: TranslationReview[];
  /** The version of each translation that was released last. */
  liveTranslations: ByLanguage<number>;
  recordings: Record<string, Recording>;
  /** The version of each story that the app has. */
  live: Record<string, number>;
  /** The recordings that the app has, by the time they were added. */
  audio: Record<string, string>;
  /** Stories taken out of the app, with the version that was taken out. Only a later version can go back. */
  withdrawn: Record<string, number>;
  releases: { at: string; by: string; stories: number }[];
  log: Entry[];
  settings: Settings;
  /** People review only in their own profession. Off in the steps from before that rule. */
  ownField: boolean;
  /** Who wrote a story on this site. Stories that came as a file have nobody here. */
  authors: Record<string, string>;
  /** The stories in the order in which they first went to the app, so that no later one moves an earlier one. */
  released: string[];
  /** Who has seen every ending of which story. */
  played: { by: string; storyId: string; at: string }[];
  /** Who voted, by the id of a story or an idea. */
  votes: Record<string, string[]>;
  ideas: { id: string; by: string; text: string; at: string }[];
  /** The server sends a thank-you note, and the wish for a fee, only to the admin and the person it is about. */
  thanks: { to: string; text: string; at: string }[];
  fee: Record<string, boolean>;
  choices: Record<string, Choices>;
  limits: Limits;
}

/** Where a story is on its way to the app. */
export type Status = 'review' | 'changes' | 'record' | 'listen' | 'ready';

export const isUnder18 = (story: Problem) => story.ageSet === '8-12' || story.ageSet === '13-17';

export const versionOf = (state: State, id: string) => (state.edits[id]?.length ?? 0) + 1;

export function textOf(state: State, original: Problem, version = versionOf(state, original.id)): Problem {
  return version === 1 ? original : state.edits[original.id][version - 2];
}

/** The latest word of each reviewer on the text as it is now. */
export function verdicts(state: State, id: string): Review[] {
  const version = versionOf(state, id);
  const latest = new Map<string, Review>();
  const story = state.stories.find((s) => s.id === id)!;
  for (const r of state.reviews)
    if (r.storyId === id && r.version === version && (!state.ownField || inField(roleOf(state, r.by)!, story))) latest.set(r.by, r);
  return [...latest.values()];
}

/** Can approve a story. */
export const isExpert = (person: Person) => isExpertRole(person.role);
const isExpertRole = (role: Role) => role !== 'admin' && role !== 'language-checker';

/** Whose profession each subject is. */
export const SUBJECT_ROLES: Record<Subject, Role[]> = {
  'cyber-security': ['cyber-expert'],
  finances: ['finance-consultant'],
  relations: ['counsellor', 'psychologist'],
};

/** Child psychologists look after every story for under 18s. The others have their subject, for all ages. */
export const inField = (role: Role, story: Pick<Problem, 'ageSet' | 'subject'>) =>
  role === 'child-psychologist'
    ? story.ageSet === '8-12' || story.ageSet === '13-17'
    : SUBJECT_ROLES[story.subject].includes(role);

/** People review the stories of their own profession, and never their own story. */
export const canReview = (state: State, story: Problem, person: Person) =>
  isExpert(person) && state.authors[story.id] !== person.id && (!state.ownField || inField(person.role, story));

/** The reviewed stories of this person that are in the app. A story counts once every ending was seen. */
export const liveCount = (state: State, person: Person) =>
  Object.keys(state.live).filter(
    (id) =>
      state.reviews.some((r) => r.by === person.id && r.storyId === id) &&
      state.played.some((p) => p.by === person.id && p.storyId === id),
  ).length;

/** Votes are for stories and ideas outside someone's own profession. */
export function canVoteFor(state: State, id: string, person: Person): boolean {
  if (!isExpert(person) || liveCount(state, person) < state.limits.vote) return false;
  const story = state.stories.find((s) => s.id === id);
  if (story) return state.authors[id] !== person.id && !inField(person.role, story);
  const idea = state.ideas.find((i) => i.id === id);
  return idea !== undefined && roleOf(state, idea.by) !== person.role;
}

export const canWrite = (state: State, person: Person) =>
  isExpert(person) && liveCount(state, person) >= state.limits.write;

const roleOf = (state: State, id: string) => state.people.find((p) => p.id === id)?.role;

export interface Approvals {
  given: number;
  needed: number;
  /** A story for under 18s also needs a child psychologist among its approvals. */
  childExpertMissing: boolean;
  /** Every story needs someone who knows its subject. */
  subjectExpertMissing: boolean;
}

export function approvals(state: State, story: Problem): Approvals {
  const yes = verdicts(state, story.id).filter((r) => r.verdict === 'approve');
  return {
    given: yes.length,
    needed: isUnder18(story) ? state.settings.under18 : state.settings.adults,
    childExpertMissing: isUnder18(story) && !yes.some((r) => roleOf(state, r.by) === 'child-psychologist'),
    subjectExpertMissing:
      state.ownField && !yes.some((r) => SUBJECT_ROLES[story.subject].includes(roleOf(state, r.by)!)),
  };
}

export function statusOf(state: State, story: Problem): Status {
  if (verdicts(state, story.id).some((r) => r.verdict === 'changes')) return 'changes';
  const { given, needed, childExpertMissing, subjectExpertMissing } = approvals(state, story);
  if (given < needed || childExpertMissing || subjectExpertMissing) return 'review';
  const recording = state.recordings[story.id];
  if (recording?.version !== versionOf(state, story.id)) return 'record';
  return recording.heardBy ? 'ready' : 'listen';
}

/** True when the story can go to the app. Without recordings, the phone's own voice reads it. */
export function canGoLive(state: State, story: Problem): boolean {
  const status = statusOf(state, story);
  return status === 'ready' || (!state.settings.waitForAudio && (status === 'record' || status === 'listen'));
}

/** True when this person's review is what the story is waiting for. */
export function waitsFor(state: State, story: Problem, person: Person): boolean {
  if (!canReview(state, story, person) || statusOf(state, story) !== 'review') return false;
  if (verdicts(state, story.id).some((r) => r.by === person.id)) return false;
  const { given, needed, childExpertMissing, subjectExpertMissing } = approvals(state, story);
  if (person.role === 'child-psychologist' && childExpertMissing) return true;
  const knowsSubject = SUBJECT_ROLES[story.subject].includes(person.role);
  if (knowsSubject && subjectExpertMissing) return true;
  // The last free places are kept for the experts who are still missing.
  return given + Number(childExpertMissing) + Number(subjectExpertMissing) < needed;
}

/** The recording of the text as it is now, once someone has accepted it. */
function acceptedAudio(state: State, id: string): string | undefined {
  const recording = state.recordings[id];
  return recording?.version === versionOf(state, id) && recording.heardBy ? recording.at : undefined;
}

/**
 * The stories that the next release adds or replaces. A new month goes out as a whole, and only after
 * the months before it. After that, a corrected story can go out by itself. A story that a reviewer
 * wrote belongs to no month, and goes out by itself after the first month.
 */
export function toSend(state: State): Problem[] {
  const send: Problem[] = [];
  let earlierOut = true;
  let firstMonthOut = false;
  for (const month of state.months) {
    const stories = state.stories.filter((s) => month.includes(s.id));
    const isNew = (s: Problem) => !(s.id in state.live) && !(s.id in state.withdrawn);
    const wholeMonth: boolean = earlierOut && stories.filter(isNew).every((s) => canGoLive(state, s));
    earlierOut = wholeMonth;
    if (month === state.months[0]) firstMonthOut = wholeMonth;
    for (const s of stories) {
      const version = versionOf(state, s.id);
      const audio = acceptedAudio(state, s.id);
      const differs = state.live[s.id] !== version || (audio !== undefined && state.audio[s.id] !== audio);
      if (isNew(s) ? wholeMonth : differs && canGoLive(state, s) && state.withdrawn[s.id] !== version) send.push(s);
    }
  }
  for (const s of state.stories) {
    if (!(s.id in state.authors) || !canGoLive(state, s)) continue;
    const version = versionOf(state, s.id);
    const audio = acceptedAudio(state, s.id);
    const differs = state.live[s.id] !== version || (audio !== undefined && state.audio[s.id] !== audio);
    if (firstMonthOut && differs && state.withdrawn[s.id] !== version) send.push(s);
  }
  return send;
}

/** Where a translation is on its way to the app. An old one was made from an earlier English text. */
export type TranslationStatus = 'missing' | 'old' | 'review' | 'changes' | 'ready';

export function translationOf(state: State, language: Translated, id: string) {
  const all = state.translations[language]?.[id] ?? [];
  return all.length ? { ...all[all.length - 1], version: all.length } : undefined;
}

/** The latest word of each person on the translation as it is now. */
export function translationVerdicts(state: State, language: Translated, id: string): TranslationReview[] {
  const version = translationOf(state, language, id)?.version;
  const latest = new Map<string, TranslationReview>();
  for (const r of state.translationReviews)
    if (r.language === language && r.storyId === id && r.version === version) latest.set(r.by, r);
  return [...latest.values()];
}

/** One person who reads the language well is enough, because experts have approved what the story says. */
export function translationStatus(state: State, language: Translated, id: string): TranslationStatus {
  const now = translationOf(state, language, id);
  if (!now) return 'missing';
  if (now.of !== versionOf(state, id)) return 'old';
  const latest = translationVerdicts(state, language, id);
  if (latest.some((r) => r.verdict === 'changes')) return 'changes';
  return latest.length ? 'ready' : 'review';
}

/**
 * The approved translations that the next release adds or replaces. A translation never holds a story
 * up, because the app shows English until there is one.
 */
export function translationsToSend(state: State): { language: Translated; id: string; version: number }[] {
  const going = toSend(state).map((s) => s.id);
  return TRANSLATED.flatMap((language) =>
    state.stories.flatMap(({ id }) => {
      if (translationStatus(state, language, id) !== 'ready') return [];
      if (!going.includes(id) && state.live[id] !== versionOf(state, id)) return [];
      const { version } = translationOf(state, language, id)!;
      return state.liveTranslations[language]?.[id] === version ? [] : [{ language, id, version }];
    }),
  );
}

export const LIMITS = {
  title: 40,
  opening: 175,
  text: 160,
  pause: 80,
  label: 28,
  result: 116,
  endingTitle: 26,
  endingText: 210,
  takeaway: 80,
};

/** One piece of text of a part, with a path to change it. */
export interface Field {
  path: string[];
  name: string;
  value: string;
  max: number;
}

/** Works for a story and for a translation, which has its texts at the same places. */
export function fieldsOf(texts: Problem | Texts, part: string): Field[] {
  const story = texts as Problem;
  const field = (name: string, value: string, max: number, ...path: string[]): Field => ({ name, value, max, path });
  if (part === 'opening')
    return [
      field('Title', story.title, LIMITS.title, 'title'),
      field('Opening', story.opening, LIMITS.opening, 'opening'),
    ];
  if (part === 'takeaway') return [field('Takeaway', story.takeaway, LIMITS.takeaway, 'takeaway')];
  const card: Card | undefined = story.cards[part];
  if (card)
    return [
      field('Card', card.text, LIMITS.text, 'cards', part, 'text'),
      ...(['left', 'right'] as const).flatMap((side) => [
        field(`${side === 'left' ? 'Left' : 'Right'} choice`, card[side].label, LIMITS.label, 'cards', part, side, 'label'),
        field('What it led to', card[side].result, LIMITS.result, 'cards', part, side, 'result'),
      ]),
      ...(card.pause ? [field('Pause question', card.pause, LIMITS.pause, 'cards', part, 'pause')] : []),
    ];
  const ending = story.endings[part];
  return ending
    ? [
        field('Ending title', ending.title, LIMITS.endingTitle, 'endings', part, 'title'),
        field('Ending', ending.text, LIMITS.endingText, 'endings', part, 'text'),
      ]
    : [];
}

/** A copy of the story with some of its texts replaced. */
export function withText<T extends Problem | Texts>(story: T, changes: { path: string[]; value: string }[], asTyped = false): T {
  const copy = structuredClone(story);
  for (const { path, value } of changes) {
    let place = copy as unknown as Record<string, unknown>;
    for (const key of path.slice(0, -1)) place = place[key] as Record<string, unknown>;
    place[path[path.length - 1]] = asTyped ? value : value.trim();
  }
  return copy;
}

export const partsOf = (story: Problem) => [
  'opening',
  ...Object.keys(story.cards).sort(),
  ...Object.keys(story.endings).sort(),
  'takeaway',
];

/** Everything the voice reads, in letters. Recordings are paid by the letter. */
export const lettersOf = (story: Problem) =>
  partsOf(story)
    .flatMap((part) => fieldsOf(story, part))
    .reduce((sum, f) => sum + f.value.length, 0);

/** The steps that change something. Each one is written to the log, which only ever grows. */
export type Action =
  | { type: 'addStories'; stories: Problem[] }
  | { type: 'sendStory'; story: Problem }
  | { type: 'played'; storyId: string }
  | { type: 'vote'; id: string; on: boolean }
  | { type: 'idea'; text: string }
  | { type: 'choices'; choices: Choices }
  | { type: 'fee'; talk: boolean }
  | { type: 'thank'; to: string; text: string }
  | { type: 'limits'; limits: Limits }
  | { type: 'ownField' }
  | { type: 'review'; storyId: string; version: number; verdict: Review['verdict']; comment?: string }
  | { type: 'comment'; storyId: string; part: string; text: string; must: boolean }
  | { type: 'notes'; storyId: string; version: number; notes: Note[] }
  | { type: 'feedback'; answers: AppAnswers }
  | { type: 'solve'; id: string; done: boolean }
  | { type: 'edit'; storyId: string; version: number; changes: { path: string[]; value: string }[] }
  | { type: 'addTranslations'; language: Translated; translations: Record<string, Texts> }
  | {
      type: 'translate';
      language: Translated;
      storyId: string;
      version: number;
      /** The English version that was on the page beside it. */
      of: number;
      changes: { path: string[]; value: string }[];
    }
  | {
      type: 'reviewTranslation';
      language: Translated;
      storyId: string;
      version: number;
      verdict: Review['verdict'];
      comment?: string;
    }
  | { type: 'record'; storyIds: string[] }
  | { type: 'heard'; storyId: string; recordedAt: string }
  | { type: 'release' }
  | { type: 'withdraw'; storyId: string }
  | { type: 'settings'; settings: Settings }
  | { type: 'addPerson'; person: Person }
  | { type: 'removePerson'; id: string }
  | { type: 'closePerson'; id: string; closed: boolean }
  | { type: 'link'; id: string };

/** A step that was allowed, as the server keeps it. The state is all of them, one after the other. */
export interface Event {
  id: number;
  at: string;
  by: string;
  action: Action;
}

/** Does the steps that come with the site itself: the first admin and the first month. */
export const SITE: Person = { id: 'site', name: 'The site', role: 'admin' };

export const EMPTY: State = {
  people: [],
  stories: [],
  months: [],
  edits: {},
  reviews: [],
  comments: [],
  feedback: [],
  translations: {},
  translationReviews: [],
  liveTranslations: {},
  recordings: {},
  live: {},
  audio: {},
  withdrawn: {},
  releases: [],
  log: [],
  settings: { under18: 2, adults: 1, waitForAudio: true },
  ownField: false,
  authors: {},
  released: [],
  played: [],
  votes: {},
  ideas: [],
  thanks: [],
  fee: {},
  choices: {},
  limits: { vote: 10, write: 25 },
};

/** Every version of the texts of one story, the first one first. */
export interface StoryTexts extends Partial<Record<Translated, Texts[]>> {
  en: Problem[];
}

/** Null when these texts are from before the newest version. */
export function withTexts(state: State, all: Map<string, StoryTexts>, ids: string[]): State | null {
  const next = { ...state, stories: [...state.stories], edits: { ...state.edits }, translations: { ...state.translations } };
  for (const id of ids) {
    const texts = all.get(id);
    const at = state.stories.findIndex((s) => s.id === id);
    if (!texts || at < 0 || texts.en.length < versionOf(state, id)) return null;
    next.stories[at] = texts.en[0];
    if (id in state.edits) next.edits[id] = texts.en.slice(1, versionOf(state, id));
    for (const l of TRANSLATED) {
      const has = state.translations[l]?.[id]?.length ?? 0;
      const got = texts[l] ?? [];
      if (got.length < has) return null;
      if (has) next.translations[l] = { ...next.translations[l], [id]: got.slice(0, has) };
    }
  }
  return next;
}

/** One step after the other. The log is put together at the end, because copying it for each step takes long. */
export function replay(state: State, events: Event[]): State {
  const log = [...state.log];
  for (const e of events) {
    // Removing someone is the one step that looks at the log.
    const before = e.action.type === 'removePerson' ? log : [];
    const me = state.people.find((p) => p.id === e.by) ?? SITE;
    state = reduce({ ...state, log: before }, e.action, me, e.at);
    log.push(...state.log.slice(before.length));
  }
  return { ...state, log };
}

/**
 * Returns the same state when a step is not allowed. The server has the same rules in
 * `review/server/lib/Rules.php`, and a test runs both on the same steps.
 */
export function reduce(state: State, action: Action, me: Person, at: string): State {
  const logged = (next: Partial<State>, text: string, storyId?: string): State => ({
    ...state,
    ...next,
    log: [...state.log, storyId ? { at, by: me.id, text, storyId } : { at, by: me.id, text }],
  });
  const refuse = state;
  if (me.closed) return refuse;
  const expert = me.role !== 'admin';
  const story = 'storyId' in action ? state.stories.find((s) => s.id === action.storyId) : undefined;
  if ('storyId' in action && !story) return refuse;
  switch (action.type) {
    case 'addStories': {
      const ids = action.stories.map((s) => s.id);
      if (expert || !ids.length || state.stories.some((s) => ids.includes(s.id))) return refuse;
      return logged(
        { stories: [...state.stories, ...action.stories], months: [...state.months, ids] },
        `Added ${ids.length} ${ids.length === 1 ? 'story' : 'stories'}`,
      );
    }
    case 'sendStory': {
      const { story: written } = action;
      if (!canWrite(state, me) || !inField(me.role, written) || state.stories.some((s) => s.id === written.id)) return refuse;
      return logged(
        { stories: [...state.stories, written], authors: { ...state.authors, [written.id]: me.id } },
        'Wrote this story and sent it for review',
        written.id,
      );
    }
    case 'played': {
      const { storyId } = action;
      if (!expert || state.played.some((p) => p.by === me.id && p.storyId === storyId)) return refuse;
      return logged({ played: [...state.played, { by: me.id, storyId, at }] }, 'Saw every ending', storyId);
    }
    case 'vote': {
      const { id, on } = action;
      const now = state.votes[id] ?? [];
      if (!canVoteFor(state, id, me) || now.includes(me.id) === on) return refuse;
      // The record does not say for what, because people see the votes in their own field only after their review.
      return logged(
        { votes: { ...state.votes, [id]: on ? [...now, me.id] : now.filter((v) => v !== me.id) } },
        on ? 'Voted' : 'Took a vote back',
      );
    }
    case 'idea':
      if (!isExpert(me)) return refuse;
      return logged(
        { ideas: [...state.ideas, { id: `i${state.ideas.length + 1}`, by: me.id, text: action.text, at }] },
        'Sent a story idea',
      );
    case 'choices':
      if (!expert) return refuse;
      return logged({ choices: { ...state.choices, [me.id]: action.choices } }, 'Changed the choices on their own page');
    case 'fee':
      if (!expert) return refuse;
      return logged(
        { fee: { ...state.fee, [me.id]: action.talk } },
        action.talk ? 'Would like to talk about a fee' : 'No longer asks to talk about a fee',
      );
    case 'thank': {
      const person = state.people.find((p) => p.id === action.to);
      if (expert || !person || person.role === 'admin') return refuse;
      return logged({ thanks: [...state.thanks, { to: person.id, text: action.text, at }] }, `Thanked ${person.name}`);
    }
    case 'limits':
      return expert ? refuse : logged({ limits: action.limits }, 'Changed when voting and writing open');
    case 'ownField':
      if (me.id !== SITE.id || state.ownField) return refuse;
      return logged({ ownField: true }, 'From now on, people review the stories of their own profession');
    case 'review': {
      const { storyId, version, verdict } = action;
      if (!canReview(state, story!, me) || version !== versionOf(state, storyId)) return refuse;
      return logged(
        {
          reviews: [...state.reviews, { storyId, version, by: me.id, verdict, at }],
          comments: action.comment
            ? [...state.comments, newComment(state, storyId, 'story', action.comment, true, me, at)]
            : state.comments,
        },
        `${verdict === 'approve' ? 'Approved' : 'Asked for changes to'} version ${version}`,
        storyId,
      );
    }
    case 'comment':
      return logged(
        { comments: [...state.comments, newComment(state, action.storyId, action.part, action.text, action.must, me, at)] },
        'Commented',
        action.storyId,
      );
    case 'notes': {
      const { storyId, version, notes } = action;
      // Notes on an older text are kept too. Nobody should lose what they wrote.
      if (!notes.length || version < 1 || version > versionOf(state, storyId)) return refuse;
      const written = notes.map(({ kind, part, text }, i): Comment => {
        const id = `c${state.comments.length + 1 + i}`;
        return { id, storyId, version, part, text, must: false, by: me.id, at, kind };
      });
      return logged(
        { comments: [...state.comments, ...written] },
        `Wrote ${notes.length} ${notes.length === 1 ? 'note' : 'notes'} after playing version ${version}`,
        storyId,
      );
    }
    case 'feedback':
      if (!Object.keys(action.answers).length) return refuse;
      return logged(
        { feedback: [...state.feedback, { by: me.id, at, answers: action.answers }] },
        'Gave feedback about the app',
      );
    case 'solve': {
      const comment = state.comments.find((c) => c.id === action.id);
      if (!comment || (expert && comment.by !== me.id)) return refuse;
      const solved = { ...comment, done: action.done };
      if (action.done && comment.by !== me.id) solved.usedAt ??= at;
      return logged(
        { comments: state.comments.map((c) => (c === comment ? solved : c)) },
        action.done ? 'Marked a comment as solved' : 'Opened a comment again',
        comment.storyId,
      );
    }
    case 'edit': {
      const { storyId, version, changes } = action;
      if (expert || !changes.length || version !== versionOf(state, storyId)) return refuse;
      const changed = withText(textOf(state, story!), changes);
      const edits = { ...state.edits, [storyId]: [...(state.edits[storyId] ?? []), changed] };
      return logged({ edits }, `Changed the text. Version ${version + 1} needs review`, storyId);
    }
    case 'addTranslations': {
      const { language } = action;
      const added = Object.entries(action.translations);
      const known = ([id, { of }]: [string, Texts]) =>
        state.stories.some((s) => s.id === id) && of >= 1 && of <= versionOf(state, id);
      if (expert || !added.length || !added.every(known)) return refuse;
      const before = state.translations[language] ?? {};
      const now = { ...before };
      for (const [id, texts] of added) now[id] = [...(before[id] ?? []), texts];
      return logged(
        { translations: { ...state.translations, [language]: now } },
        `Added ${added.length} ${LANGUAGE[language]} ${added.length === 1 ? 'translation' : 'translations'}`,
      );
    }
    case 'translate': {
      const { language, storyId, version, of, changes } = action;
      const now = translationOf(state, language, storyId);
      if (isExpert(me) || version !== now?.version || of !== versionOf(state, storyId)) return refuse;
      // Saving without a change says that the translation also fits the new English text.
      if (!changes.length && now.of === of) return refuse;
      const all = state.translations[language]!;
      const next = [...all[storyId], { ...withText(all[storyId][version - 1], changes), of }];
      return logged(
        { translations: { ...state.translations, [language]: { ...all, [storyId]: next } } },
        `Changed the ${LANGUAGE[language]} text. Version ${version + 1} needs a check`,
        storyId,
      );
    }
    case 'reviewTranslation': {
      const { language, storyId, version, verdict, comment } = action;
      const now = translationOf(state, language, storyId);
      if (!expert || version !== now?.version || now.of !== versionOf(state, storyId)) return refuse;
      const review: TranslationReview = { language, storyId, version, by: me.id, verdict, at, ...(comment && { comment }) };
      return logged(
        { translationReviews: [...state.translationReviews, review] },
        `${verdict === 'approve' ? 'Approved' : 'Asked for changes to'} ${LANGUAGE[language]} version ${version}`,
        storyId,
      );
    }
    case 'record': {
      const { storyIds } = action;
      const approved = (id: string) => {
        const found = state.stories.find((s) => s.id === id);
        return found && !['review', 'changes'].includes(statusOf(state, found));
      };
      if (expert || !storyIds.length || !storyIds.every(approved)) return refuse;
      const recordings = { ...state.recordings };
      for (const id of storyIds) recordings[id] = { version: versionOf(state, id), at };
      return storyIds.length === 1
        ? logged({ recordings }, `Added the recording of version ${versionOf(state, storyIds[0])}`, storyIds[0])
        : logged({ recordings }, `Added the recordings of ${storyIds.length} stories`);
    }
    case 'heard': {
      const { storyId } = action;
      const recording = state.recordings[storyId];
      // Only the recording that was played can be accepted, not one that replaced it meanwhile.
      if (me.role === 'language-checker') return refuse;
      if (recording?.version !== versionOf(state, storyId) || recording.at !== action.recordedAt) return refuse;
      return logged(
        { recordings: { ...state.recordings, [storyId]: { ...recording, heardBy: me.id } } },
        `Listened to the recording of version ${recording.version} and accepted it`,
        storyId,
      );
    }
    case 'release': {
      const sent = toSend(state);
      const translated = translationsToSend(state);
      if (expert || !(sent.length + translated.length)) return refuse;
      const liveTranslations = { ...state.liveTranslations };
      for (const { language, id, version } of translated)
        liveTranslations[language] = { ...liveTranslations[language], [id]: version };
      const live = { ...state.live };
      const audio = { ...state.audio };
      const withdrawn = { ...state.withdrawn };
      const released = [...state.released, ...sent.map((s) => s.id).filter((id) => !state.released.includes(id))];
      for (const s of sent) {
        const accepted = acceptedAudio(state, s.id);
        if (accepted) audio[s.id] = accepted;
        else if (live[s.id] !== versionOf(state, s.id)) delete audio[s.id];
        live[s.id] = versionOf(state, s.id);
        delete withdrawn[s.id];
      }
      return logged(
        { live, audio, withdrawn, released, liveTranslations, releases: [...state.releases, { at, by: me.id, stories: sent.length }] },
        `Signed off and released ${sizeOf(sent.length, translated.length)}`,
      );
    }
    case 'withdraw': {
      const { storyId } = action;
      const { [storyId]: version, ...live } = state.live;
      const { [storyId]: _, ...audio } = state.audio;
      if (expert || version === undefined) return refuse;
      return logged(
        {
          live,
          audio,
          withdrawn: { ...state.withdrawn, [storyId]: version },
          releases: [...state.releases, { at, by: me.id, stories: 0 }],
        },
        `Took version ${version} out of the app`,
        storyId,
      );
    }
    case 'settings':
      return expert ? refuse : logged({ settings: action.settings }, 'Changed the approval rules');
    case 'addPerson': {
      const { person } = action;
      if (expert || state.people.some((p) => p.id === person.id)) return refuse;
      if (person.role === 'admin' && me.id !== SITE.id) return refuse;
      return logged({ people: [...state.people, person] }, `Added ${person.name}`);
    }
    case 'removePerson': {
      // Someone who has done something stays in the record. Their access can be closed instead.
      const person = state.people.find((p) => p.id === action.id);
      if (expert || !person || person.role === 'admin' || state.log.some((e) => e.by === person.id)) return refuse;
      return logged({ people: state.people.filter((p) => p !== person) }, `Removed ${person.name}`);
    }
    case 'closePerson': {
      const person = state.people.find((p) => p.id === action.id);
      if (expert || !person || person.role === 'admin' || Boolean(person.closed) === action.closed) return refuse;
      return logged(
        { people: state.people.map((p) => (p === person ? { ...p, closed: action.closed } : p)) },
        `${action.closed ? 'Closed' : 'Opened'} the access of ${person.name}`,
      );
    }
    case 'link': {
      const person = state.people.find((p) => p.id === action.id);
      if (expert || !person || person.closed) return refuse;
      return logged({}, `Made a login link for ${person.name}`);
    }
  }
}

/** What a release holds, in words. */
export const sizeOf = (stories: number, translations: number) =>
  [
    stories && `${stories} ${stories === 1 ? 'story' : 'stories'}`,
    translations && `${translations} ${translations === 1 ? 'translation' : 'translations'}`,
  ]
    .filter(Boolean)
    .join(' and ');

const newComment = (
  state: State,
  storyId: string,
  part: string,
  text: string,
  must: boolean,
  me: Person,
  at: string,
): Comment => ({
  id: `c${state.comments.length + 1}`,
  storyId,
  version: versionOf(state, storyId),
  part,
  text,
  must,
  by: me.id,
  at,
});
