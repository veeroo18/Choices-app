import { PROBLEMS } from '../../src/content/problems';
import { TRANSLATIONS } from '../../src/content/translations';
import { approvals, EMPTY, reduce, statusOf, versionOf, waitsFor, type Action, type Person, type State } from './rules';

const ADMIN: Person = { id: 'admin', name: 'veer', role: 'admin' };
const CHILD: Person = { id: 'example-child', name: 'Example child psychologist', role: 'child-psychologist' };
const PSYCH: Person = { id: 'example-psych', name: 'Example psychologist', role: 'psychologist' };
const LANGUAGE_CHECK: Person = { id: 'example-language', name: 'Example Marathi checker', role: 'language-checker' };
const COUNSEL: Person = { id: 'example-counsel', name: 'Example counsellor', role: 'counsellor' };

/** The 48 stories of the first month, as they are in the app. */
const START_STATE: State = {
  ...EMPTY,
  people: [ADMIN, CHILD, PSYCH, COUNSEL, LANGUAGE_CHECK],
  stories: PROBLEMS,
  months: [PROBLEMS.map((p) => p.id)],
};

const yes = (storyId: string, version = 1): Action => ({ type: 'review', storyId, version, verdict: 'approve' });

/** Example reviews, so that every step of the month can be seen at once. None of them is real. */
const STEPS: [Person, Action][] = [
  [ADMIN, { type: 'addTranslations', language: 'mr', translations: TRANSLATIONS.mr! }],
  [ADMIN, { type: 'addTranslations', language: 'hi', translations: TRANSLATIONS.hi! }],
  [CHILD, yes('8-12-finances-dragon-kite')],
  [COUNSEL, yes('8-12-finances-dragon-kite')],
  [CHILD, yes('8-12-relations-new-kid')],
  [PSYCH, yes('8-12-relations-new-kid')],
  [PSYCH, yes('8-12-cyber-security-free-coins')],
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
  [PSYCH, yes('41-75-cyber-security-ringing-phone')],
  [COUNSEL, yes('41-75-relations-three-letters')],
  [
    COUNSEL,
    {
      type: 'comment',
      storyId: '18-40-finances-just-in-case',
      part: '2b',
      text: 'Naming one of the forgotten subscriptions would make this card feel more real. Fine to approve without it.',
      must: false,
    },
  ],
  [COUNSEL, yes('18-40-finances-just-in-case')],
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
  const experts = [CHILD, PSYCH, COUNSEL];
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
