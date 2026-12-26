import type { Language } from '../content/languages';
import { cleanName } from '../content/names';
import { SKILLS, type AgeSet, type Problem, type Skill } from '../content/problems';
import {
  ALL_SUBJECTS,
  INCLUDED_SUBJECT,
  isWithdrawn,
  picksNeeded,
  pickableSubjects,
  storiesOf,
  storyById,
  type SubjectId,
} from '../content/subjects';
import type { Agreed, Shared } from '../sharing/settings';
import { follow, swipesToNewEnding, type Side } from './story';

/** The part of a story that is on screen. */
export type Stage = 'opening' | 'card' | 'pause' | 'ending' | 'path' | 'done';

export interface Session {
  storyId: string;
  swipes: Side[];
  stage: Stage;
  /** What this play-through earned, for the page after the story. Replays earn nothing twice. */
  gained?: { levels: { skill: Skill; level: number }[]; badges: Badge[]; firstFinish?: boolean };
}

/** What is remembered about a story that was finished at least once. */
export interface StoryRecord {
  endings: string[];
  /** The cards decided on so far. Each one counts once towards its skill, so replays can't farm levels. */
  cards: string[];
  lastSwipes: Side[];
}

/** Where the player stood when a week began, to show what is new since then. */
export interface WeekStart {
  week: number;
  stories: number;
  points: Record<Skill, number>;
}

export interface Player {
  /** A parent has agreed. Only asked for the age sets under 18. */
  parentAgreed: boolean;
  /** A pet name, kept on this device only. Empty until the player has chosen one. */
  name: string;
  /** Has seen or skipped the short guide to the app. The settings can open it again. */
  guided: boolean;
  picks: SubjectId[];
  /** The local date of the first visit, as YYYY-MM-DD. */
  startedOn: string;
  /** The last day the app was open. */
  visitedOn: string;
  /** The day the player came back after a break, for a welcome on that day. */
  backOn: string | null;
  /** Weeks opened early with the button in the test version. */
  extraWeeks: number;
  readAloud: boolean;
  /** The reading voice, by its voiceURI. Empty means the best one on the device. */
  voice: string;
  calm: boolean;
  sound: boolean;
  vibration: boolean;
  /** Adds to our own totals and sends fault reports. Only for adults, once `asked` has it. */
  counts: boolean;
  /** What this player was already told or asked about. */
  asked: Shared[];
  /** What this player said yes to. */
  agreed: Agreed[];
  session: Session | null;
  /** Other stories that were left part of the way through, by story id. */
  paused: Record<string, Session>;
  stories: Record<string, StoryRecord>;
  weekStart: WeekStart | null;
  /** Times a different answer was given after the pause. */
  secondThoughts: number;
  saferChoices: number;
}

/** Everything the app remembers. Each age set has its own player, so switching loses nothing. */
export interface Progress {
  version: 2;
  /** The same for every age on this device. */
  language: Language;
  /** The language page was answered. Until then, `language` is only a guess from the device. */
  languageChosen: boolean;
  age: AgeSet | null;
  /** The age played before the age page was opened. */
  lastAge: AgeSet | null;
  players: Partial<Record<AgeSet, Player>>;
}

export const NEW_PROGRESS: Progress = { version: 2, language: 'en', languageChosen: false, age: null, lastAge: null, players: {} };

export type Action =
  | { type: 'pickAge'; age: AgeSet; today: string }
  | { type: 'changeAge' }
  | { type: 'setLanguage'; language: Language }
  | { type: 'askLanguage' }
  | { type: 'visit'; today: string }
  | { type: 'agree' }
  | { type: 'setName'; name: string }
  | { type: 'guide'; open: boolean }
  | { type: 'pickSubjects'; picks: SubjectId[] }
  | { type: 'openStory'; storyId: string }
  | { type: 'begin' }
  | { type: 'swipe'; side: Side }
  | { type: 'show'; stage: 'card' | 'path' | 'done' }
  | { type: 'replay'; from: 'start' | 'newEnding' }
  | { type: 'closeStory' }
  | { type: 'set'; setting: 'readAloud' | 'calm' | 'sound' | 'vibration' | 'counts'; on: boolean }
  | { type: 'answerSharing'; shared: Shared[]; agreed: Agreed[] }
  | { type: 'share'; item: Agreed; on: boolean }
  | { type: 'setVoice'; voice: string }
  | { type: 'openNextWeek' }
  | { type: 'restore'; progress: Progress }
  | { type: 'deleteAll' };

const newPlayer = (age: AgeSet, today: string): Player => ({
  parentAgreed: !needsParent(age),
  name: '',
  guided: false,
  picks: [],
  startedOn: today,
  visitedOn: today,
  backOn: null,
  extraWeeks: 0,
  readAloud: age === '8-12',
  voice: '',
  calm: age === '41-75',
  sound: true,
  vibration: true,
  counts: true,
  asked: [],
  agreed: [],
  session: null,
  paused: {},
  stories: {},
  weekStart: null,
  secondThoughts: 0,
  saferChoices: 0,
});

export const needsParent = (age: AgeSet) => age === '8-12' || age === '13-17';

export function reduce(progress: Progress, action: Action): Progress {
  switch (action.type) {
    case 'pickAge': {
      const player = progress.players[action.age] ?? newPlayer(action.age, action.today);
      return { ...progress, age: action.age, players: { ...progress.players, [action.age]: player } };
    }
    case 'changeAge': {
      // An age that no parent has agreed to was never played.
      const played = progress.age && progress.players[progress.age]?.parentAgreed;
      return { ...progress, age: null, lastAge: played ? progress.age : progress.lastAge };
    }
    case 'setLanguage':
      return { ...progress, language: action.language, languageChosen: true };
    case 'askLanguage':
      return { ...progress, languageChosen: false };
    // The page keeps the language it is in, whatever the backup was made in.
    case 'restore':
      return { ...action.progress, language: progress.language, languageChosen: true };
    case 'deleteAll':
      return { ...NEW_PROGRESS, language: progress.language };
  }
  const { age } = progress;
  const player = age && progress.players[age];
  if (!player) return progress;
  return { ...progress, players: { ...progress.players, [age]: reducePlayer(player, age, action) } };
}

type PlayerAction = Exclude<Action, { type: 'pickAge' | 'changeAge' | 'setLanguage' | 'askLanguage' | 'restore' | 'deleteAll' }>;

function reducePlayer(player: Player, age: AgeSet, action: PlayerAction): Player {
  const { session } = player;
  switch (action.type) {
    case 'visit': {
      const weekStart = weekStartOn(player, action.today);
      if (action.today === player.visitedOn) return weekStart === player.weekStart ? player : { ...player, weekStart };
      const away = daysSince1970(action.today) - daysSince1970(player.visitedOn);
      return { ...player, weekStart, visitedOn: action.today, backOn: away >= BREAK_DAYS ? action.today : null };
    }
    case 'agree':
      return { ...player, parentAgreed: true };
    case 'setName':
      return { ...player, name: cleanName(action.name) || player.name };
    case 'guide':
      return { ...player, guided: !action.open };
    case 'pickSubjects': {
      const allowed = pickableSubjects(age);
      const picks = [...new Set(action.picks)].filter((s) => allowed.includes(s));
      return picks.length === picksNeeded(age) ? { ...player, picks } : player;
    }
    case 'openStory':
      return openStory(player, action.storyId);
    case 'begin':
      return session ? { ...player, session: { ...session, stage: 'card' } } : player;
    case 'swipe':
      return session?.stage === 'card' ? swipe(player, age, session, action.side) : player;
    case 'show':
      return session ? { ...player, session: { ...session, stage: action.stage } } : player;
    case 'replay': {
      const problem = session && storyById(session.storyId);
      if (!problem) return player;
      const found = player.stories[problem.id]?.endings ?? [];
      const last = session.swipes.length ? session.swipes : (player.stories[problem.id]?.lastSwipes ?? []);
      const swipes = action.from === 'start' ? [] : (swipesToNewEnding(problem, last, found) ?? []);
      return { ...player, session: { storyId: problem.id, swipes, stage: 'card' } };
    }
    case 'closeStory':
      return { ...player, session: null };
    case 'set':
      return { ...player, [action.setting]: action.on };
    case 'answerSharing':
      return {
        ...player,
        asked: [...new Set([...player.asked, ...action.shared])],
        agreed: [...player.agreed.filter((c) => !action.shared.includes(c)), ...action.agreed],
      };
    case 'share':
      return { ...player, agreed: [...player.agreed.filter((c) => c !== action.item), ...(action.on ? [action.item] : [])] };
    case 'setVoice':
      return { ...player, voice: action.voice };
    case 'openNextWeek': {
      const next = { ...player, extraWeeks: player.extraWeeks + 1 };
      return { ...next, weekStart: weekStartOn(next, player.visitedOn) };
    }
  }
}

/** Part of the way through: at least one swipe made, and no ending yet. */
const isUnfinished = (session: Session | null) =>
  Boolean(session?.swipes.length) && (session!.stage === 'card' || session!.stage === 'pause');

export function unfinishedStories(player: Player): string[] {
  return [...(isUnfinished(player.session) ? [player.session!.storyId] : []), ...Object.keys(player.paused)];
}

function openStory(player: Player, storyId: string): Player {
  const { session } = player;
  if (session?.storyId === storyId && session.stage !== 'done') return player;
  const { [storyId]: waiting, ...others } = player.paused;
  return {
    ...player,
    session: waiting ?? { storyId, swipes: [], stage: 'opening' },
    paused: session && isUnfinished(session) ? { ...others, [session.storyId]: session } : others,
  };
}

function swipe(player: Player, age: AgeSet, session: Session, side: Side): Player {
  const problem = storyById(session.storyId);
  if (!problem) return player;
  const swipes = [...session.swipes, side];
  const { steps, first, ending } = follow(problem, swipes);
  const stage = first ? 'pause' : ending ? 'ending' : 'card';
  const next = { ...player, session: { ...session, swipes, stage } } satisfies Player;
  if (!ending) return next;

  const before = player.stories[problem.id] ?? { endings: [], cards: [], lastSwipes: [] };
  const fresh = steps.filter((s) => !before.cards.includes(s.cardId));
  const after: Player = {
    ...next,
    stories: {
      ...player.stories,
      [problem.id]: {
        endings: [...new Set([...before.endings, ending])],
        cards: [...before.cards, ...fresh.map((s) => s.cardId)],
        lastSwipes: swipes,
      },
    },
    secondThoughts: player.secondThoughts + fresh.filter((s) => s.first && s.first !== s.choice).length,
    saferChoices: player.saferChoices + fresh.filter((s) => s.choice.safer).length,
  };
  const oldLevels = skillLevels(player.stories);
  const levels = skillLevels(after.stories);
  const oldBadges = earnedBadges(player, age);
  const gained = {
    levels: SKILLS.filter((s) => levels[s].level > oldLevels[s].level).map((skill) => ({
      skill,
      level: levels[skill].level,
    })),
    badges: earnedBadges(after, age).filter((b) => !oldBadges.includes(b)),
    firstFinish: !(problem.id in player.stories),
  };
  return { ...after, session: { ...next.session, gained } };
}

/* ---------- the week ---------- */

/** New stories a week for each subject. */
export const STORIES_PER_SUBJECT = 1;
/** Weeks that an unplayed story stays, counting the one it arrives in. */
export const WEEKS_KEPT = 4;

const DAY = 86_400_000;
/** Days away after which the player is welcomed back. */
const BREAK_DAYS = 7;

const daysSince1970 = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY;

/** Days since 1970 of the Monday that starts the week of a date. 1970-01-01 was a Thursday. */
function monday(date: string): number {
  const day = daysSince1970(date);
  return day - ((((day + 3) % 7) + 7) % 7);
}

/** 0 in the week of the first visit. A clock that was set back never takes weeks away. */
export function weekIndex(player: Player, today: string): number {
  return Math.max(0, (monday(today) - monday(player.startedOn)) / 7) + player.extraWeeks;
}

export const openSubjects = (player: Player): SubjectId[] => [INCLUDED_SUBJECT, ...player.picks];

/** The stories that arrive in one week. Swapping a subject keeps the ones already finished. */
export function storiesOfWeek(player: Player, age: AgeSet, week: number): Problem[] {
  const open = openSubjects(player);
  return ALL_SUBJECTS.flatMap((subject) =>
    storiesOf(age, subject)
      .slice(week * STORIES_PER_SUBJECT, (week + 1) * STORIES_PER_SUBJECT)
      .filter((story) => !isWithdrawn(story.id) && (open.includes(subject) || story.id in player.stories)),
  );
}

const weeksWritten = (player: Player, age: AgeSet) =>
  Math.ceil(Math.max(...openSubjects(player).map((s) => storiesOf(age, s).length)) / STORIES_PER_SUBJECT);

/** Kept for the whole week, and taken again when a new one begins. */
function weekStartOn(player: Player, today: string): WeekStart {
  const week = weekIndex(player, today);
  if (player.weekStart && player.weekStart.week >= week) return player.weekStart;
  // In the first week everything is new.
  const stories = week === 0 ? {} : player.stories;
  return { week, stories: Object.keys(stories).length, points: skillPoints(stories) };
}

export function weekView(player: Player, age: AgeSet, today: string) {
  const week = weekIndex(player, today);
  const finished = (story: Problem) => story.id in player.stories;
  const unfinished = unfinishedStories(player);
  const stories = storiesOfWeek(player, age, week);
  const earlier = Array.from({ length: Math.min(week, weeksWritten(player, age)) }, (_, w) =>
    storiesOfWeek(player, age, w).map((story) => ({ story, weeksOld: week - w })),
  ).flat();
  return {
    week,
    /** Empty when the stories for this week are not written yet. */
    stories,
    done: stories.filter(finished).length,
    /** Unplayed stories of earlier weeks. One that was started stays until it is finished. */
    saved: earlier
      .filter((e) => e.weeksOld < WEEKS_KEPT || unfinished.includes(e.story.id))
      .filter((e) => !finished(e.story))
      .map(({ story, weeksOld }) => ({
        story,
        /** The last day it is there, as YYYY-MM-DD, or null for one that waits to be finished. */
        until:
          weeksOld < WEEKS_KEPT
            ? new Date((monday(today) + (WEEKS_KEPT - weeksOld) * 7 - 1) * DAY).toISOString().slice(0, 10)
            : null,
      })),
    /** Finished stories of earlier weeks. They stay open for replays. */
    finishedBefore: earlier.map((e) => e.story).filter(finished),
    moreWritten: week < weeksWritten(player, age) - 1,
  };
}

/** The story to play next: one that was started, then this week's, then the saved ones. */
export function nextStory(player: Player, age: AgeSet, today: string): Problem | undefined {
  const { stories, saved, finishedBefore } = weekView(player, age, today);
  const started = unfinishedStories(player);
  const waiting = [...stories, ...saved.map((s) => s.story)];
  return (
    [...waiting, ...finishedBefore].find((s) => started.includes(s.id)) ??
    waiting.find((s) => !(s.id in player.stories))
  );
}

/* ---------- growth ---------- */

/** Decisions needed for each level. Level 1 is where everyone starts. */
const LEVELS = [0, 2, 5, 9, 14, 20, 27, 35];

/** Points come from making decisions, never from which side was chosen. */
function skillPoints(stories: Player['stories']): Record<Skill, number> {
  const points: Record<Skill, number> = { notice: 0, widen: 0, weigh: 0, check: 0 };
  for (const [id, record] of Object.entries(stories))
    for (const cardId of record.cards) {
      const skill = storyById(id)?.cards[cardId]?.skill;
      if (skill) points[skill]++;
    }
  return points;
}

export interface SkillLevel {
  level: number;
  /** Decisions made since this level began. */
  have: number;
  /** Decisions from this level to the next one, or 0 at the top level. */
  need: number;
}

function levelAt(points: number): SkillLevel {
  const level = LEVELS.filter((needed) => points >= needed).length;
  const from = LEVELS[level - 1];
  return level < LEVELS.length ? { level, have: points - from, need: LEVELS[level] - from } : { level, have: 0, need: 0 };
}

const levelsAt = (points: Record<Skill, number>) =>
  Object.fromEntries(SKILLS.map((skill) => [skill, levelAt(points[skill])])) as Record<Skill, SkillLevel>;

export const skillLevels = (stories: Player['stories']) => levelsAt(skillPoints(stories));

/** What was added since the week began. */
export function newThisWeek(player: Player): { stories: number; skills: Skill[] } {
  const { stories, weekStart } = player;
  if (!weekStart) return { stories: 0, skills: [] };
  const before = levelsAt(weekStart.points);
  const now = skillLevels(stories);
  return {
    stories: Math.max(0, Object.keys(stories).length - weekStart.stories),
    skills: SKILLS.filter((skill) => now[skill].level > before[skill].level),
  };
}

export const BADGES = ['firstStory', 'secondThought', 'safer', 'fullWeek', 'everyEnding', 'allSkills'] as const;
export type Badge = (typeof BADGES)[number];

export function earnedBadges(player: Player, age: AgeSet): Badge[] {
  const finished = Object.entries(player.stories);
  const fullWeek = Array.from({ length: weeksWritten(player, age) }, (_, w) => storiesOfWeek(player, age, w)).some(
    (week) => week.length > 0 && week.every((s) => s.id in player.stories),
  );
  const earned: Record<Badge, boolean> = {
    firstStory: finished.length > 0,
    secondThought: player.secondThoughts > 0,
    safer: player.saferChoices >= 3,
    fullWeek,
    everyEnding: finished.some(([id, r]) => r.endings.length === Object.keys(storyById(id)?.endings ?? {}).length),
    allSkills: Object.values(skillLevels(player.stories)).every((s) => s.level >= 2),
  };
  return BADGES.filter((b) => earned[b]);
}

/** Someone who played before there was a guide knows the app already. */
const known = ({ picks }: Pick<Player, 'picks'>) => ({ guided: picks.length > 0 });

/** Fills in settings that were added after a player was saved. */
export function withDefaults(progress: Progress): Progress {
  const players = Object.entries(progress.players).map(([age, player]) => [
    age,
    { ...newPlayer(age as AgeSet, player.startedOn), ...known(player), ...player },
  ]);
  return {
    ...NEW_PROGRESS,
    ...progress,
    languageChosen: progress.languageChosen ?? players.length > 0,
    players: Object.fromEntries(players),
  };
}

const isStories = (value: unknown): value is Player['stories'] =>
  typeof value === 'object' &&
  value !== null &&
  Object.values(value).every((r) => [r?.endings, r?.cards, r?.lastSwipes].every(Array.isArray));

/** Settings and counts are of the kind a new player has. Ones that a later version added may be missing. */
const isPlayer = (saved: Record<string, unknown>, age: AgeSet): boolean => {
  const { picks, startedOn, stories } = saved;
  if (typeof startedOn !== 'string' || Number.isNaN(daysSince1970(startedOn)) || !isStories(stories)) return false;
  if (!Array.isArray(picks) || new Set(picks).size !== picks.length) return false;
  if (picks.length > picksNeeded(age) || !picks.every((p) => pickableSubjects(age).includes(p))) return false;
  return Object.entries(newPlayer(age, startedOn)).every(
    ([key, value]) =>
      !['boolean', 'number', 'string'].includes(typeof value) || !(key in saved) || typeof saved[key] === typeof value,
  );
};

const isWeekStart = (value: unknown): value is WeekStart => {
  const { week, stories, points } = (value ?? {}) as Partial<WeekStart>;
  return [week, stories, ...SKILLS.map((skill) => points?.[skill])].every((n) => typeof n === 'number');
};

/** Checks a backup file before it replaces what is saved. */
export function parseBackup(text: string): Progress | null {
  try {
    const data = JSON.parse(text);
    if (data?.version !== 2 || typeof data.players !== 'object' || !data.players) return null;
    const players: Progress['players'] = {};
    for (const age of ['8-12', '13-17', '18-40', '41-75'] as const) {
      const saved = data.players[age];
      if (!saved) continue;
      if (!isPlayer(saved, age)) return null;
      const weekStart = isWeekStart(saved.weekStart) ? saved.weekStart : null;
      // A yes counts for the browser it was given in, so the question comes again.
      const answers = { asked: [], agreed: [] };
      const name = cleanName(saved.name ?? '');
      players[age] = { ...newPlayer(age, saved.startedOn), ...known(saved), ...saved, ...answers, name, weekStart, session: null, paused: {} };
    }
    return { ...NEW_PROGRESS, age: data.age in players ? data.age : null, players };
  } catch {
    return null;
  }
}
