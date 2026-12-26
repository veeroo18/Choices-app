import { PROBLEMS } from '../../src/content/problems';
import type { Problem } from '../../src/content/problems';
import { TRANSLATIONS } from '../../src/content/translations';
import type { PlayerNote } from './server';
import { withText, fieldsOf, partsOf, approvals, EMPTY, reduce, statusOf, versionOf, waitsFor, type Action, type Person, type State } from './rules';

const ADMIN: Person = { id: 'admin', name: 'veer', role: 'admin' };
const CHILD: Person = { id: 'example-child', name: 'Asha (example)', role: 'child-psychologist' };
const PSYCH: Person = { id: 'example-psych', name: 'Meera (example)', role: 'psychologist' };
const LANGUAGE_CHECK: Person = { id: 'example-language', name: 'Sanjay (example)', role: 'language-checker' };
const COUNSEL: Person = { id: 'example-counsel', name: 'Farhan (example)', role: 'counsellor' };
const CHILD_2: Person = { id: 'example-child-2', name: 'Kabir (example)', role: 'child-psychologist' };
const FINANCE: Person = { id: 'example-finance', name: 'Rohan (example)', role: 'finance-consultant' };
const CYBER: Person = { id: 'example-cyber', name: 'Dev (example)', role: 'cyber-expert' };
const CYBER_2: Person = { id: 'example-cyber-2', name: 'Nisha (example)', role: 'cyber-expert' };
const HEALTH: Person = { id: 'example-health', name: 'Leena (example)', role: 'health-expert' };

/** The 48 stories of the first month, as they are in the app. */
const START_STATE: State = {
  ...EMPTY,
  ownField: true,
  people: [ADMIN, CHILD, CHILD_2, PSYCH, COUNSEL, FINANCE, CYBER, CYBER_2, HEALTH, LANGUAGE_CHECK],
  stories: PROBLEMS,
  months: [PROBLEMS.map((p) => p.id)],
};

const yes = (storyId: string, version = 1): Action => ({ type: 'review', storyId, version, verdict: 'approve' });

/** Example reviews, so that every step of the month can be seen at once. None of them is real. */
const STEPS: [Person, Action][] = [
  [ADMIN, { type: 'addTranslations', language: 'mr', translations: TRANSLATIONS.mr! }],
  [ADMIN, { type: 'addTranslations', language: 'hi', translations: TRANSLATIONS.hi! }],
  [CHILD, yes('8-12-finances-dragon-kite')],
  [FINANCE, yes('8-12-finances-dragon-kite')],
  [CHILD, yes('8-12-relations-new-kid')],
  [PSYCH, yes('8-12-relations-new-kid')],
  [CYBER, yes('8-12-cyber-security-free-coins')],
  [CYBER, yes('41-75-cyber-security-video-call')],
  [
    CHILD,
    {
      type: 'comment',
      storyId: '8-12-cyber-security-secret-level',
      part: 'ending-2',
      text: 'The first ending says the account is reported. This one only says it is blocked. Please say here too that an adult reports it.',
      must: true,
    },
  ],
  [CHILD, { type: 'review', storyId: '8-12-cyber-security-secret-level', version: 1, verdict: 'changes' }],
  [CHILD, yes('13-17-relations-two-sides')],
  [COUNSEL, yes('13-17-relations-two-sides')],
  [CHILD, yes('13-17-finances-diwali-money')],
  [CYBER, yes('41-75-cyber-security-ringing-phone')],
  [COUNSEL, yes('41-75-relations-three-letters')],
  [
    FINANCE,
    {
      type: 'comment',
      storyId: '18-40-finances-just-in-case',
      part: '2b',
      text: 'Naming one of the forgotten subscriptions would make this card feel more real. Fine to approve without it.',
      must: false,
    },
  ],
  [FINANCE, yes('18-40-finances-just-in-case')],
  [PSYCH, yes('18-40-relations-the-joke')],
  [ADMIN, { type: 'record', storyIds: ['8-12-finances-dragon-kite', '41-75-cyber-security-ringing-phone'] }],
];

export function sampleState(): State {
  const start = Date.now() - (STEPS.length + 1) * 9 * 60_000;
  const at = (i: number) => new Date(start + i * 9 * 60_000).toISOString();
  const state = STEPS.reduce((s, [me, action], i) => {
    const next = reduce(s, action, me, at(i));
    return action.type === 'review' ? reduce(next, { type: 'played', storyId: action.storyId }, me, at(i)) : next;
  }, withPast(START_STATE));
  return hear(state, '41-75-cyber-security-ringing-phone', at(STEPS.length));
}

const hear = (state: State, storyId: string, at: string) =>
  reduce(state, { type: 'heard', storyId, recordedAt: state.recordings[storyId].at }, COUNSEL, at);

/** Example only: lets the example reviewers approve everything that waits for a review. */
export function finishReviews(state: State): State {
  const at = new Date().toISOString();
  const experts = [CHILD, CHILD_2, PSYCH, COUNSEL, FINANCE, CYBER, CYBER_2];
  for (const story of state.stories) {
    for (const me of experts) if (statusOf(state, story) === 'changes') state = reduce(state, yes(story.id, versionOf(state, story.id)), me, at);
    while (statusOf(state, story) === 'review') {
      const next = experts.find((p) => waitsFor(state, story, p));
      if (!next || approvals(state, story).given > experts.length) break;
      state = reduce(state, yes(story.id, versionOf(state, story.id)), next, at);
    }
  }
  return state;
}

/** Example only: accepts every recording that nobody has listened to yet. */
export function hearAll(state: State): State {
  const at = new Date().toISOString();
  for (const story of state.stories)
    if (statusOf(state, story) === 'listen') state = hear(state, story.id, at);
  return state;
}

/** Every ending of the stories that the examples have reviewed. */
export function sampleSeen(state: State): Record<string, string[]> {
  return Object.fromEntries(
    state.reviews.flatMap((r) => {
      const story = state.stories.find((s) => s.id === r.storyId);
      return story ? [[`${r.by} ${r.storyId}`, Object.keys(story.endings)]] : [];
    }),
  );
}

/** Reviews of each example person: this month first, then the months before it. */
const PAST: [Person, number[]][] = [
  [CHILD, [4, 21, 24, 19, 26, 14]],
  [CHILD_2, [3, 9, 6, 12]],
  [PSYCH, [8, 17, 11, 16, 9]],
  [COUNSEL, [1, 7]],
  [FINANCE, [5, 8, 9]],
  [CYBER, [6, 13, 12, 10, 8]],
  [CYBER_2, [2, 6]],
];

/** As if the site had been in use for some months. None of these people, stories or numbers is real. */
function withPast(state: State): State {
  const now = new Date();
  const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString();
  const live: State['live'] = {};
  const reviews: State['reviews'] = [];
  const played: State['played'] = [];
  for (const [{ id: by }, months] of PAST) {
    let number = 0;
    months.forEach((count, back) => {
      const at = back
        ? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 15)).toISOString()
        : now.toISOString();
      for (let i = 0; i < count; i++) {
        const storyId = `past-${by}-${number++}`;
        live[storyId] = 2;
        reviews.push({ storyId, version: 1, by, verdict: i === 3 ? 'changes' : 'approve', at });
        if (i === 3) reviews.push({ storyId, version: 2, by, verdict: 'approve', at });
        played.push({ by, storyId, at });
      }
    });
  }
  return {
    ...state,
    live,
    reviews,
    played,
    votes: {
      '8-12-finances-dragon-kite': [PSYCH.id, CYBER.id],
      '18-40-relations-the-joke': [CHILD.id, CYBER.id, FINANCE.id],
      '8-12-relations-new-kid': [CYBER.id],
      '41-75-cyber-security-ringing-phone': [PSYCH.id, CHILD.id, FINANCE.id, CHILD_2.id],
      i1: [CYBER.id, CHILD.id],
    },
    ideas: [
      { id: 'i1', by: COUNSEL.id, at: daysAgo(3), text: 'A teenager is asked to keep a friend’s secret that worries them.' },
      { id: 'i2', by: FINANCE.id, at: daysAgo(1), text: 'A cousin asks someone to sign as guarantor for a loan, at a family dinner.' },
    ],
    thanks: [
      { to: CHILD.id, at: daysAgo(2), text: 'Your note on the two endings of “The secret level” is making the story safer. Thank you.' },
      { to: COUNSEL.id, at: daysAgo(5), text: 'Thank you for the first stories. Players can read all of them now.' },
    ],
    fee: { [CYBER.id]: true },
    choices: {
      [CHILD_2.id]: { listed: false, credit: false },
      [CHILD.id]: { listed: true, credit: true },
      [CYBER.id]: { listed: true, credit: true },
    },
  };
}

/** The texts of a first-month story for the same age and subject, in the same places. */
export function exampleTexts(story: Problem): Problem {
  const from = PROBLEMS.filter((p) => p.ageSet === story.ageSet && p.subject === story.subject).find(
    (p) => partsOf(p).join() === partsOf(story).join(),
  )!;
  const texts = partsOf(from).flatMap((part) => fieldsOf(from, part).map(({ path, value }) => ({ path, value })));
  const filled = withText(story, [...texts, { path: ['title'], value: 'My example story' }]);
  for (const id of Object.keys(from.cards))
    for (const side of ['left', 'right'] as const) if (from.cards[id][side].safer) filled.cards[id][side].safer = true;
  return from.source ? { ...filled, source: from.source } : filled;
}

/** Example feedback from players. None of it is real. */
export const exampleNotes: PlayerNote[] = [
  { story: '18-40-finances-just-in-case', kinds: ['real'], note: 'I had three subscriptions like this. Cancelled one after playing.', unread: true },
  { story: '18-40-finances-just-in-case', kinds: ['confusing'], note: 'I did not understand what happens to the money in the second ending.', unread: true },
  { story: '41-75-cyber-security-ringing-phone', kinds: ['wrong'], note: 'My bank never asks me to press 1. The caller here should say something else.', unread: true },
  { story: '18-40-finances-just-in-case', kinds: ['real'], note: '', unread: false },
  { story: '18-40-finances-just-in-case', kinds: [], note: 'गोष्ट छान आहे. शेवट अजून थोडा मोठा हवा होता.', language: 'mr' as const, unread: false },
].map((n, i) => ({ language: 'en', ...n, id: 100 - i, day: `2026-12-${26 - i}`, version: 1, age: n.story.startsWith('41') ? '41-75' : '18-40' }) as PlayerNote);
