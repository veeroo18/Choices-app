import { createContext } from 'react';
import { FIRST_CARD, PROBLEMS, type AgeSet, type Problem, type Subject } from '../../src/content/problems';
import { isExpert, isUnder18, waitsFor, partsOf, fieldsOf, withText, type Person, type State } from './rules';

/** Thanks for the reviewers: what counts, what it earns, and what it opens. */

export interface Draft {
  id: string;
  by: string;
  story: Problem;
  /** Set once it is on its way through the reviews. */
  sent?: boolean;
}

/** What a reviewer decides about their own page. */
export interface Choices {
  listed: boolean;
  credit: boolean;
  /** Seen by the admin only, and never linked to the score. */
  fee: 'none' | 'talk';
}
export const FIRST_CHOICES: Choices = { listed: true, credit: false, fee: 'none' };

/** Work from before the first story of the click-through version. */
export interface Before {
  /** Contributions in months gone by, the latest first. */
  months: number[];
  thisMonth: number;
  /** Reviewed stories that are in the app. */
  live: number;
  badges: Badge[];
}

export interface Extra {
  before: Record<string, Before>;
  /** Who voted, by the id of a story or an idea. */
  votes: Record<string, string[]>;
  drafts: Draft[];
  ideas: { id: string; by: string; text: string; at: string }[];
  thanks: { to: string; text: string; at: string }[];
  choices: Record<string, Choices>;
  limits: { vote: number; write: number };
}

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

/** Every rule in one place, worked out from what has happened. Nothing is counted twice. */
export function recognise(state: State, extra: Extra, seen: Record<string, string[]>) {
  const before = (p: Person): Before => extra.before[p.id] ?? { months: [], thisMonth: 0, live: 0, badges: [] };
  const seenAll = (p: Person, story: Problem) =>
    Object.keys(story.endings).every((e) => seen[`${p.id} ${story.id}`]?.includes(e));

  /** A story counts once, for an approval and a request for changes alike, and only when it was played to every ending. */
  const reviewed = (p: Person) =>
    state.stories.filter((s) => state.reviews.some((r) => r.by === p.id && r.storyId === s.id) && seenAll(p, s));
  const checked = (p: Person) =>
    new Set(state.translationReviews.filter((r) => r.by === p.id).map((r) => `${r.language} ${r.storyId}`)).size;
  /** Notes that someone else has solved. Solving your own note earns nothing. */
  const usedNotes = (p: Person) => state.comments.filter((c) => c.by === p.id && c.done && c.doneBy !== p.id).length;

  const contribution = (p: Person) => {
    const { months, thisMonth } = before(p);
    const now = thisMonth + reviewed(p).length + checked(p) + usedNotes(p);
    return { this: now, last: months[0] ?? 0, all: now + months.reduce((a, b) => a + b, 0) };
  };
  /** Only for the reviewer's own eyes. */
  const live = (p: Person) => before(p).live + reviewed(p).filter((s) => s.id in state.live).length;

  const badges = (p: Person): Badge[] => {
    const mine = reviewed(p);
    const reviews = state.reviews.filter((r) => r.by === p.id);
    const got: Record<Badge, boolean> = {
      first: mine.length + checked(p) > 0,
      caught: reviews.some((r) => r.verdict === 'changes' && r.version < (state.live[r.storyId] ?? 0)),
      sharp: usedNotes(p) >= 5,
      again: reviews.some((r) => reviews.some((o) => o.storyId === r.storyId && o.version < r.version)),
      set: mine.length >= 3,
      author: state.stories.some((s) => state.authors[s.id] === p.id && s.id in state.live),
    };
    return BADGES.filter((b) => got[b] || before(p).badges.includes(b));
  };
  /** Three stories at a time: enough for a tea break. Reviewed ones stay in their set until it is done. */
  const set = (p: Person): { story: Problem; done: boolean }[] => {
    const all = state.stories
      .map((story) => ({ story, done: state.reviews.some((r) => r.by === p.id && r.storyId === story.id) }))
      .filter(({ story, done }) => done || waitsFor(state, story, p));
    for (let i = 0; i < all.length; i += 3) if (all.slice(i, i + 3).some((s) => !s.done)) return all.slice(i, i + 3);
    return [];
  };
  const choices = (p: Person) => extra.choices[p.id] ?? FIRST_CHOICES;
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
    reviewers,
    contribution,
    live,
    badges,
    choices,
    ranking,
    isLead,
    set,
    counts: (p: Person, story: Problem) => reviewed(p).includes(story),
    medals: (p: Person) => MEDALS.filter((m) => contribution(p).all >= m.at),
    /** Opens votes. Each vote is then for something outside the person's own profession. */
    votesOpen: (p: Person) => isExpert(p) && live(p) >= extra.limits.vote,
    canWrite: (p: Person) => isExpert(p) && live(p) >= extra.limits.write,
    votes: (id: string) => extra.votes[id] ?? [],
    withVote: (id: string, p: Person) => {
      const now = extra.votes[id] ?? [];
      return { ...extra.votes, [id]: now.includes(p.id) ? now.filter((v) => v !== p.id) : [...now, p.id] };
    },
  };
}

export interface RecognitionTools extends ReturnType<typeof recognise> {
  extra: Extra;
  change: (next: Partial<Extra>) => void;
  /** Fills a draft with the texts of another story. Only in the click-through version. */
  example?: (story: Problem) => Problem;
}

/** Empty on the real site, which then shows none of this. */
export const Recognition = createContext<RecognitionTools | null>(null);

/* ---------- writing ---------- */

/** 44 of the first 48 stories have this shape: 4 decisions, 6 cards, 4 endings. */
const SHAPE = PROBLEMS.find((p) => p.id === '8-12-cyber-security-secret-level')!;

export function newStory(id: string, ageSet: AgeSet, subject: Subject): Problem {
  const { source: _, help: __, ...shape } = SHAPE;
  const empty = partsOf(shape).flatMap((part) => fieldsOf(shape, part).map(({ path }) => ({ path, value: '' })));
  const story = withText({ ...shape, id, ageSet, subject }, empty);
  for (const card of Object.values(story.cards)) for (const side of [card.left, card.right]) delete side.safer;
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
    .filter((f) => !f.value.trim() || f.value.length > f.max).length;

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
