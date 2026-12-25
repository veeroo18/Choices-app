import type { Card, Problem } from '../../src/content/problems';

export type Role = 'admin' | 'child-psychologist' | 'psychologist' | 'counsellor';

export interface Person {
  id: string;
  name: string;
  role: Role;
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
  by: string;
  at: string;
  done?: boolean;
}

export interface Recording {
  version: number;
  at: string;
  /** Who listened to all of it and found it good. */
  heardBy?: string;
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
  /** Every text a story has had after the first one, oldest first. Versions are never changed. */
  edits: Record<string, Problem[]>;
  reviews: Review[];
  comments: Comment[];
  recordings: Record<string, Recording>;
  /** The version of each story that the app has. */
  live: Record<string, number>;
  releases: { at: string; by: string; stories: number }[];
  log: Entry[];
  settings: Settings;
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
  for (const r of state.reviews) if (r.storyId === id && r.version === version) latest.set(r.by, r);
  return [...latest.values()];
}

const roleOf = (state: State, id: string) => state.people.find((p) => p.id === id)?.role;

export interface Approvals {
  given: number;
  needed: number;
  /** A story for under 18s also needs a child psychologist among its approvals. */
  childExpertMissing: boolean;
}

export function approvals(state: State, story: Problem): Approvals {
  const yes = verdicts(state, story.id).filter((r) => r.verdict === 'approve');
  return {
    given: yes.length,
    needed: isUnder18(story) ? state.settings.under18 : state.settings.adults,
    childExpertMissing: isUnder18(story) && !yes.some((r) => roleOf(state, r.by) === 'child-psychologist'),
  };
}

export function statusOf(state: State, story: Problem): Status {
  if (verdicts(state, story.id).some((r) => r.verdict === 'changes')) return 'changes';
  const { given, needed, childExpertMissing } = approvals(state, story);
  if (given < needed || childExpertMissing) return 'review';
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
  if (person.role === 'admin' || statusOf(state, story) !== 'review') return false;
  if (verdicts(state, story.id).some((r) => r.by === person.id)) return false;
  const { given, needed, childExpertMissing } = approvals(state, story);
  // The last free place on a story for under 18s is kept for a child psychologist.
  return person.role === 'child-psychologist' || !childExpertMissing || given < needed - 1;
}

/** Stories whose text in the app is missing or older than the one that is ready. */
export const toSend = (state: State, stories: Problem[]) =>
  stories.filter((s) => canGoLive(state, s) && state.live[s.id] !== versionOf(state, s.id));

/** The first release needs the whole month. After that, a corrected story can go out by itself. */
export function canRelease(state: State, stories: Problem[]): boolean {
  if (state.releases.length === 0) return stories.every((s) => canGoLive(state, s));
  return toSend(state, stories).length > 0;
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

export function fieldsOf(story: Problem, part: string): Field[] {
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
export function withText(story: Problem, changes: { path: string[]; value: string }[]): Problem {
  const copy = structuredClone(story);
  for (const { path, value } of changes) {
    let place = copy as unknown as Record<string, unknown>;
    for (const key of path.slice(0, -1)) place = place[key] as Record<string, unknown>;
    place[path[path.length - 1]] = value.trim();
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
  | { type: 'review'; storyId: string; verdict: Review['verdict']; comment?: string }
  | { type: 'comment'; storyId: string; part: string; text: string; must: boolean }
  | { type: 'solve'; id: string; done: boolean }
  | { type: 'edit'; story: Problem }
  | { type: 'record'; storyIds: string[] }
  | { type: 'heard'; storyId: string }
  | { type: 'release'; stories: Problem[] }
  | { type: 'settings'; settings: Settings }
  | { type: 'addPerson'; person: Person }
  | { type: 'removePerson'; id: string }
  | { type: 'replace'; state: State };

export function reduce(state: State, action: Action, me: Person, at: string): State {
  const logged = (next: Partial<State>, text: string, storyId?: string): State => ({
    ...state,
    ...next,
    log: [...state.log, { at, by: me.id, text, storyId }],
  });
  const expert = me.role !== 'admin';
  const refuse = state;
  switch (action.type) {
    case 'review': {
      if (!expert) return refuse;
      const { storyId, verdict } = action;
      const version = versionOf(state, storyId);
      const approved = verdict === 'approve';
      return logged(
        {
          reviews: [...state.reviews, { storyId, version, by: me.id, verdict, at }],
          comments: action.comment
            ? [...state.comments, newComment(state, storyId, 'story', action.comment, true, me, at)]
            : state.comments,
        },
        `${approved ? 'Approved' : 'Asked for changes to'} version ${version}`,
        storyId,
      );
    }
    case 'comment':
      return logged(
        { comments: [...state.comments, newComment(state, action.storyId, action.part, action.text, action.must, me, at)] },
        'Commented',
        action.storyId,
      );
    case 'solve': {
      const comment = state.comments.find((c) => c.id === action.id);
      return logged(
        { comments: state.comments.map((c) => (c.id === action.id ? { ...c, done: action.done } : c)) },
        action.done ? 'Marked a comment as solved' : 'Opened a comment again',
        comment?.storyId,
      );
    }
    case 'edit': {
      if (expert) return refuse;
      const { id } = action.story;
      const edits = { ...state.edits, [id]: [...(state.edits[id] ?? []), action.story] };
      return logged({ edits }, `Changed the text. Version ${edits[id].length + 1} needs review`, id);
    }
    case 'record': {
      if (expert || !action.storyIds.length) return refuse;
      const recordings = { ...state.recordings };
      for (const id of action.storyIds) recordings[id] = { version: versionOf(state, id), at };
      const [only] = action.storyIds;
      return action.storyIds.length === 1
        ? logged({ recordings }, `Made the recording of version ${versionOf(state, only)}`, only)
        : logged({ recordings }, `Made the recordings of ${action.storyIds.length} stories`);
    }
    case 'heard': {
      const recording = state.recordings[action.storyId];
      if (!recording) return refuse;
      return logged(
        { recordings: { ...state.recordings, [action.storyId]: { ...recording, heardBy: me.id } } },
        `Listened to the recording of version ${recording.version} and accepted it`,
        action.storyId,
      );
    }
    case 'release': {
      if (expert || !canRelease(state, action.stories)) return refuse;
      const sent = toSend(state, action.stories);
      const live = { ...state.live };
      for (const s of sent) live[s.id] = versionOf(state, s.id);
      return logged(
        { live, releases: [...state.releases, { at, by: me.id, stories: sent.length }] },
        `Signed off and released ${sent.length} ${sent.length === 1 ? 'story' : 'stories'}`,
      );
    }
    case 'settings':
      return expert ? refuse : logged({ settings: action.settings }, 'Changed the approval rules');
    case 'addPerson':
      return expert ? refuse : logged({ people: [...state.people, action.person] }, `Added ${action.person.name}`);
    case 'removePerson': {
      // Someone who has reviewed stays in the record, so only people without reviews can go.
      if (expert || state.log.some((e) => e.by === action.id)) return refuse;
      const name = state.people.find((p) => p.id === action.id)?.name;
      return logged({ people: state.people.filter((p) => p.id !== action.id) }, `Removed ${name}`);
    }
    case 'replace':
      return action.state;
  }
}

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
