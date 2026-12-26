import { createContext } from 'react';
import { FIRST_CARD, PROBLEMS, type AgeSet, type Helpline, type Problem, type Subject } from '../../src/content/problems';
import {
  canWrite,
  fieldsOf,
  isExpert,
  isUnder18,
  liveCount,
  partsOf,
  waitsFor,
  withText,
  type Choices,
  type Person,
  type State,
} from './rules';
import type { Dispatch } from './server';

/** Thanks for the reviewers: what counts, what it earns, and what it opens. */

/** A story that is still being written. It stays in the browser of its writer until it is sent. */
export interface Draft {
  id: string;
  by: string;
  story: Problem;
}

export const FIRST_CHOICES: Choices = { listed: true, credit: false };

export const MEDALS = [
  { id: 'bronze', name: 'Bronze', at: 10 },
  { id: 'silver', name: 'Silver', at: 25 },
  { id: 'gold', name: 'Gold', at: 50 },
  { id: 'platinum', name: 'Platinum', at: 100 },
] as const;
export type Medal = (typeof MEDALS)[number];

export const BADGES = ['first', 'caught', 'sharp', 'again', 'set', 'author'] as const;
export type Badge = (typeof BADGES)[number];
export const BADGE: Record<Badge, { name: string; how: string }> = {
  first: { name: 'First review', how: 'Review a story.' },
  caught: { name: 'Caught in time', how: 'Ask for a change that is made before the story goes out.' },
  sharp: { name: 'Sharp eye', how: 'Have 5 of your notes solved.' },
  again: { name: 'Second look', how: 'Review a story again after its text has changed.' },
  set: { name: 'Tea break', how: 'Finish a set of three stories.' },
  author: { name: 'Storyteller', how: 'Write a story that is approved and goes into the app.' },
};

export type Period = 'this' | 'last' | 'all';

/** The month in India, such as 2026-12, so that everyone sees the same ranking. */
const monthOf = (time: number) => new Date(time + 5.5 * 3_600_000).toISOString().slice(0, 7);

function monthBefore(month: string) {
  const [year, number] = month.split('-').map(Number);
  return number === 1 ? `${year - 1}-12` : `${year}-${String(number - 1).padStart(2, '0')}`;
}

/** Works everything out from the record. Nothing is counted twice, and nothing is taken away. */
export function recognise(state: State, now = Date.now()) {
  /** The time each contribution counted for the first time. */
  const timesOf = (p: Person): string[] => {
    const reviews = new Map<string, string>();
    for (const r of state.reviews) if (r.by === p.id && !reviews.has(r.storyId)) reviews.set(r.storyId, r.at);
    // A story counts once, for an approval and a request for changes alike, and only when every ending was seen.
    const stories = state.played
      .filter((one) => one.by === p.id && reviews.has(one.storyId))
      .map((one) => (one.at > reviews.get(one.storyId)! ? one.at : reviews.get(one.storyId)!));
    const checks = new Map<string, string>();
    for (const r of state.translationReviews) {
      const key = `${r.language} ${r.storyId}`;
      if (r.by === p.id && !checks.has(key)) checks.set(key, r.at);
    }
    return [...stories, ...checks.values(), ...usedNotes(p).map((c) => c.usedAt!)];
  };
  /** Notes that someone else has solved at least once. Solving your own note earns nothing. */
  const usedNotes = (p: Person) => state.comments.filter((c) => c.by === p.id && c.usedAt);
  const times = new Map(state.people.map((p) => [p.id, timesOf(p)]));

  const thisMonth = monthOf(now);
  const contribution = (p: Person): Record<Period, number> => {
    const months = (times.get(p.id) ?? []).map((at) => monthOf(Date.parse(at)));
    return {
      this: months.filter((m) => m === thisMonth).length,
      last: months.filter((m) => m === monthBefore(thisMonth)).length,
      all: months.length,
    };
  };
  const hasReviewed = (p: Person, id: string) => state.reviews.some((r) => r.by === p.id && r.storyId === id);
  const counts = (p: Person, id: string) =>
    hasReviewed(p, id) && state.played.some((one) => one.by === p.id && one.storyId === id);

  const badges = (p: Person): Badge[] => {
    const reviews = state.reviews.filter((r) => r.by === p.id);
    const stories = new Set(reviews.map((r) => r.storyId).filter((id) => counts(p, id))).size;
    const got: Record<Badge, boolean> = {
      first: stories > 0 || state.translationReviews.some((r) => r.by === p.id),
      caught: reviews.some((r) => r.verdict === 'changes' && r.version < (state.live[r.storyId] ?? 0)),
      sharp: usedNotes(p).length >= 5,
      again: reviews.some((r) => reviews.some((o) => o.storyId === r.storyId && o.version < r.version)),
      set: stories >= 3,
      author: Object.keys(state.live).some((id) => state.authors[id] === p.id),
    };
    return BADGES.filter((b) => got[b]);
  };
  /** Three stories at a time: enough for a tea break. Reviewed ones stay in their set until it is done. */
  const set = (p: Person, age: AgeSet | 'all' = 'all'): { story: Problem; done: boolean }[] => {
    const all = state.stories
      .filter((story) => age === 'all' || story.ageSet === age)
      .map((story) => ({ story, done: hasReviewed(p, story.id) }))
      .filter(({ story, done }) => done || waitsFor(state, story, p));
    for (let i = 0; i < all.length; i += 3) if (all.slice(i, i + 3).some((s) => !s.done)) return all.slice(i, i + 3);
    return [];
  };
  const choices = (p: Person) => state.choices[p.id] ?? FIRST_CHOICES;
  const reviewers = state.people.filter((p) => p.role !== 'admin' && !p.closed);

  /** The people who agreed to be listed, most contributions first. Equal numbers share a place. */
  const ranking = (period: Period, role?: Person['role']) => {
    const rows = reviewers
      .filter((p) => choices(p).listed && (!role || p.role === role))
      .map((person) => ({ person, count: contribution(person)[period] }))
      .sort((a, b) => b.count - a.count || a.person.name.localeCompare(b.person.name));
    return rows.map((row) => ({ ...row, place: rows.findIndex((r) => r.count === row.count) + 1 }));
  };
  const isLead = (p: Person, period: Period = 'this') =>
    ranking(period, p.role).some((r) => r.person.id === p.id && r.place === 1 && r.count > 0);

  return {
    state,
    reviewers,
    contribution,
    /** Only for the reviewer's own eyes. */
    live: (p: Person) => liveCount(state, p),
    badges,
    choices,
    ranking,
    isLead,
    set,
    counts,
    medals: (p: Person) => MEDALS.filter((m) => contribution(p).all >= m.at),
    /** Opens votes. Each vote is then for something outside the person's own profession. */
    votesOpen: (p: Person) => isExpert(p) && liveCount(state, p) >= state.limits.vote,
    canWrite: (p: Person) => canWrite(state, p),
    votes: (id: string) => state.votes[id] ?? [],
  };
}

export interface RecognitionTools extends ReturnType<typeof recognise> {
  dispatch: Dispatch;
  drafts: Draft[];
  setDrafts: (drafts: Draft[]) => void;
  /** Fills a draft with the texts of another story. Only in the click-through version. */
  example?: (story: Problem) => Problem;
}

export const Recognition = createContext<RecognitionTools>(null!);

/* ---------- writing ---------- */

/** 44 of the first 48 stories have this shape: 4 decisions, 6 cards, 4 endings. */
const SHAPE = PROBLEMS.find((p) => p.id === '8-12-cyber-security-secret-level')!;

/** The helplines that players of each age see after a cyber security story. */
const HELPLINES_FOR: Record<AgeSet, Helpline[]> = {
  '8-12': ['child'],
  '13-17': ['child', 'cyber-fraud'],
  '18-40': ['cyber-fraud'],
  '41-75': ['cyber-fraud'],
};

export function newStory(id: string, ageSet: AgeSet, subject: Subject): Problem {
  const { source: _, help: __, ...shape } = SHAPE;
  const empty = partsOf(shape).flatMap((part) => fieldsOf(shape, part).map(({ path }) => ({ path, value: '' })));
  const story: Problem = withText({ ...shape, id, ageSet, subject }, empty);
  for (const card of Object.values(story.cards)) for (const side of [card.left, card.right]) delete side.safer;
  if (subject === 'cyber-security') story.help = HELPLINES_FOR[ageSet];
  return story;
}

/** Shows what goes where in the preview until the writer has filled it in. */
export function withHints(story: Problem): Problem {
  const hints = partsOf(story).flatMap((part) =>
    fieldsOf(story, part)
      .filter((f) => !f.value.trim())
      .map((f) => ({ path: f.path, value: f.name === 'Card' ? `Card ${part}` : f.name })),
  );
  return withText(story, hints);
}

export const wordsLeft = (story: Problem) =>
  partsOf(story)
    .flatMap((part) => fieldsOf(story, part))
    .filter((f) => !f.value.trim() || f.value.trim().length > f.max).length;

/** What keeps a story from being sent, or undefined when it is complete. The server checks the same. */
export function missing(story: Problem): string | undefined {
  const words = wordsLeft(story);
  if (words) return `${words} ${words === 1 ? 'text is' : 'texts are'} still empty or too long.`;
  const cyber = story.subject === 'cyber-security';
  const { source } = story;
  if (cyber && !source) return 'A cyber security story needs a source for its facts.';
  if (source && !(source.title.trim() && /^https:\/\/[^\s/]+\.[^\s]+$/.test(source.url.trim())))
    return 'The source needs a name and an address that starts with https://.';
  if (cyber && !Object.values(story.cards).some((c) => c.left.safer || c.right.safer))
    return 'A cyber security story needs at least one choice marked as safer.';
}

/** What the writer has to think of, by part. */
export const HELP: Record<string, string> = {
  opening: 'Where the player is, who is there, and what is about to happen.',
  [FIRST_CARD]: 'The first decision. Both choices should be tempting.',
  '2a': 'What happens after the left choice of card 1.',
  '2b': 'What happens after the right choice of card 1.',
  '3': 'Both ways meet here, so it has to make sense after either.',
  '4a': 'The last decision after the left choice. The player answers twice, with the pause question in between.',
  '4b': 'The last decision after the right choice. The player answers twice, with the pause question in between.',
  takeaway: 'One thought to keep. It has to fit every ending.',
};

export const rulesFor = (story: Problem) =>
  isUnder18(story)
    ? 'Someone else who knows the subject and a child psychologist both have to approve it.'
    : 'Someone else who knows the subject has to approve it.';
