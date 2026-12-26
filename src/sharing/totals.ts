import type { Language } from '../content/languages';
import type { AgeSet } from '../content/problems';
import type { Player } from '../game/progress';
import { RELEASES } from '../storage/releases';

/** The same as `STEPS` in `review/server/lib/Analytics.php`. */
export type Step = 'start' | '1' | '2' | '3' | '4' | 'end';

/** The step that was just made in a story that is played for the first time. Replays are not counted. */
export function stepBetween(before: Player, after: Player): { story: string; step: Step } | null {
  const [was, is] = [before.session, after.session];
  if (!was || !is || was.storyId !== is.storyId || is.storyId in before.stories) return null;
  const story = is.storyId;
  if (was.stage === 'opening' && is.stage === 'card') return { story, step: 'start' };
  if (is.swipes.length !== was.swipes.length + 1) return null;
  return { story, step: is.stage === 'ending' ? 'end' : (String(is.swipes.length) as Step) };
}

/** The same step for Google, by name. Replays have names of their own. It never says what was chosen. */
export function eventBetween(before: Player, after: Player): string | null {
  const step = stepBetween(before, after)?.step;
  if (step) return step === 'start' || step === 'end' ? `story_${step}` : `story_swipe_${step}`;
  const [was, is] = [before.session, after.session];
  if (!was || !is || was.storyId !== is.storyId || !(is.storyId in before.stories)) return null;
  if (is.stage === 'card' && was.stage !== 'card' && was.stage !== 'pause') return 'story_replay';
  return is.stage === 'ending' && is.swipes.length === was.swipes.length + 1 ? 'story_replay_end' : null;
}

/**
 * Adds one to a total on our own server. It carries no number for the player or the device, so two
 * of them can't be linked. What can't be sent now is left out, never kept for later.
 */
function send(path: 'count' | 'fault', body: object) {
  fetch(RELEASES + path, {
    method: 'POST',
    // Plain text needs no extra request to ask for permission.
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify(body),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    keepalive: true,
  }).catch(() => {});
}

export const countStep = (age: AgeSet, story: string, step: Step) => send('count', { age, story, step });

const VISIT = 'choices-counted-on';

/** Once a day for each age on a device. The day is remembered on the device only. */
export function countVisit(age: AgeSet, language: Language, today: string) {
  try {
    const key = `${VISIT}-${age}`;
    if (localStorage.getItem(key) === today) return;
    localStorage.setItem(key, today);
  } catch {
    return;
  }
  send('count', { age, step: 'visit', language });
}

const MAX_FAULTS = 3;
let faults = 0;

/** What went wrong and where in the code, without addresses. Faults of browser extensions are left out. */
export function faultOf(error: unknown, origin: string): { message: string; place: string } | null {
  if (!(error instanceof Error)) return null;
  const line = error.stack?.split('\n').find((l) => l.includes(`${origin}/`));
  if (!line) return null;
  return {
    message: `${error.name}: ${error.message}`.replace(/\w+:\/\/\S+/g, '(address)').slice(0, 200),
    place: line.match(/([\w.-]+\.js)[^:]*(:\d+:\d+)/)?.slice(1).join('') ?? '',
  };
}

const browser = () => navigator.userAgent.match(/(Firefox|SamsungBrowser|Edg|OPR|Chrome|Version)\/\d+/)?.[0] ?? '';

export function sendFault(error: unknown) {
  const fault = faultOf(error, location.origin);
  if (!fault || faults >= MAX_FAULTS) return;
  faults++;
  send('fault', { ...fault, browser: browser() });
}
