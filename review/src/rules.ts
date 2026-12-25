import type { Card, Problem } from '../../src/content/problems';

export type Role = 'admin' | 'child-psychologist' | 'psychologist' | 'counsellor';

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

/** The recording of the text as it is now, once someone has accepted it. */
function acceptedAudio(state: State, id: string): string | undefined {
  const recording = state.recordings[id];
  return recording?.version === versionOf(state, id) && recording.heardBy ? recording.at : undefined;
}

/**
 * The stories that the next release adds or replaces. A new month goes out as a whole, and only after
 * the months before it. After that, a corrected story can go out by itself.
 */
export function toSend(state: State): Problem[] {
  const send: Problem[] = [];
  let earlierOut = true;
  for (const month of state.months) {
    const stories = state.stories.filter((s) => month.includes(s.id));
    const isNew = (s: Problem) => !(s.id in state.live) && !(s.id in state.withdrawn);
    const wholeMonth: boolean = earlierOut && stories.filter(isNew).every((s) => canGoLive(state, s));
    earlierOut = wholeMonth;
    for (const s of stories) {
      const version = versionOf(state, s.id);
      const audio = acceptedAudio(state, s.id);
      const differs = state.live[s.id] !== version || (audio !== undefined && state.audio[s.id] !== audio);
      if (isNew(s) ? wholeMonth : differs && canGoLive(state, s) && state.withdrawn[s.id] !== version) send.push(s);
    }
  }
  return send;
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
  | { type: 'addStories'; stories: Problem[] }
  | { type: 'review'; storyId: string; version: number; verdict: Review['verdict']; comment?: string }
  | { type: 'comment'; storyId: string; part: string; text: string; must: boolean }
  | { type: 'notes'; storyId: string; version: number; notes: Note[] }
  | { type: 'feedback'; answers: AppAnswers }
  | { type: 'solve'; id: string; done: boolean }
  | { type: 'edit'; storyId: string; version: number; changes: { path: string[]; value: string }[] }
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
  recordings: {},
  live: {},
  audio: {},
  withdrawn: {},
  releases: [],
  log: [],
  settings: { under18: 2, adults: 1, waitForAudio: true },
};

export const replay = (state: State, events: Event[]): State =>
  events.reduce((s, e) => reduce(s, e.action, s.people.find((p) => p.id === e.by) ?? SITE, e.at), state);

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
    case 'review': {
      const { storyId, version, verdict } = action;
      if (!expert || version !== versionOf(state, storyId)) return refuse;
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
      return logged(
        { comments: state.comments.map((c) => (c === comment ? { ...c, done: action.done } : c)) },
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
      if (recording?.version !== versionOf(state, storyId) || recording.at !== action.recordedAt) return refuse;
      return logged(
        { recordings: { ...state.recordings, [storyId]: { ...recording, heardBy: me.id } } },
        `Listened to the recording of version ${recording.version} and accepted it`,
        storyId,
      );
    }
    case 'release': {
      const sent = toSend(state);
      if (expert || !sent.length) return refuse;
      const live = { ...state.live };
      const audio = { ...state.audio };
      const withdrawn = { ...state.withdrawn };
      for (const s of sent) {
        const accepted = acceptedAudio(state, s.id);
        if (accepted) audio[s.id] = accepted;
        else if (live[s.id] !== versionOf(state, s.id)) delete audio[s.id];
        live[s.id] = versionOf(state, s.id);
        delete withdrawn[s.id];
      }
      return logged(
        { live, audio, withdrawn, releases: [...state.releases, { at, by: me.id, stories: sent.length }] },
        `Signed off and released ${sent.length} ${sent.length === 1 ? 'story' : 'stories'}`,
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
