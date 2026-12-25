import { PROBLEMS } from '../../src/content/problems';
import type { Problem } from '../../src/content/problems';
import type { Extra } from './recognition';
import { TRANSLATIONS } from '../../src/content/translations';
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
  const state = STEPS.reduce((s, [me, action], i) => reduce(s, action, me, at(i)), START_STATE);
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
    state.reviews.map((r) => [
      `${r.by} ${r.storyId}`,
      Object.keys(state.stories.find((s) => s.id === r.storyId)!.endings),
    ]),
  );
}

/** As if the site had been in use for some months. None of these people or numbers is real. */
export function sampleExtra(): Extra {
  const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
  return {
    limits: { vote: 10, write: 25 },
    before: {
      [CHILD.id]: { months: [21, 24, 19, 26, 14], thisMonth: 4, live: 101, badges: ['first', 'caught', 'sharp', 'again', 'set'] },
      [CHILD_2.id]: { months: [9, 6, 12], thisMonth: 3, live: 26, badges: ['first', 'set'] },
      [PSYCH.id]: { months: [17, 11, 16, 9], thisMonth: 8, live: 49, badges: ['first', 'caught', 'set', 'again'] },
      [COUNSEL.id]: { months: [7], thisMonth: 1, live: 9, badges: ['first'] },
      [FINANCE.id]: { months: [8, 9], thisMonth: 5, live: 17, badges: ['first', 'caught'] },
      [CYBER.id]: { months: [13, 12, 10, 8], thisMonth: 6, live: 38, badges: ['first', 'caught', 'sharp', 'set'] },
      [CYBER_2.id]: { months: [6], thisMonth: 6, live: 11, badges: ['first'] },
      [LANGUAGE_CHECK.id]: { months: [5], thisMonth: 8, live: 11, badges: ['first'] },
    },
    votes: {
      '8-12-finances-dragon-kite': [PSYCH.id, CYBER.id, CYBER_2.id],
      '18-40-relations-the-joke': [CHILD.id, CYBER.id, FINANCE.id],
      '8-12-relations-new-kid': [CYBER.id],
      'idea-1': [CYBER.id, PSYCH.id],
      '41-75-cyber-security-ringing-phone': [PSYCH.id, CHILD.id, FINANCE.id, CHILD_2.id],
    },
    drafts: [],
    ideas: [
      { id: 'idea-1', by: COUNSEL.id, at: daysAgo(3), text: 'A teenager is asked to keep a friend’s secret that worries them.' },
      { id: 'idea-2', by: FINANCE.id, at: daysAgo(1), text: 'A cousin asks someone to sign as guarantor for a loan, at a family dinner.' },
    ],
    thanks: [
      { to: CHILD.id, at: daysAgo(2), text: 'Your note on the two endings of “The secret level” is making the story safer. Thank you.' },
      { to: COUNSEL.id, at: daysAgo(5), text: 'Thank you for the first nine stories. Players can read all of them now.' },
    ],
    choices: {
      [CHILD_2.id]: { listed: false, credit: false, fee: 'none' },
      [CHILD.id]: { listed: true, credit: true, fee: 'none' },
      [CYBER.id]: { listed: true, credit: true, fee: 'talk' },
    },
  };
}

/** The texts of a first-month story for the same age and subject, in the same places. */
export function exampleTexts(story: Problem): Problem {
  const from = PROBLEMS.filter((p) => p.ageSet === story.ageSet && p.subject === story.subject).find(
    (p) => partsOf(p).join() === partsOf(story).join(),
  )!;
  const texts = partsOf(from).flatMap((part) => fieldsOf(from, part).map(({ path, value }) => ({ path, value })));
  return withText(story, [...texts, { path: ['title'], value: 'My example story' }]);
}
