import { flushSync } from 'react-dom';
import type { Action } from '../game/progress';
import { reducedMotion } from './useSwipe';

/** These change something on the page that is open, or are followed by a move to another page. */
const QUIET: Action['type'][] = ['visit', 'set', 'setVoice', 'say', 'learn', 'share', 'pickSubjects', 'openStory', 'closeStory', 'openNextWeek', 'swipe'];

/** True for an action that puts another page on the screen. A swiped card has its own way out. */
export const turnsPage = ({ type }: Action) => !QUIET.includes(type);

/**
 * Lets the old page fade out while the new one comes in. A browser without view transitions, and
 * calm motion, show the new page straight away. What comes in is in app.css, under "motion".
 */
export function change(update: () => void) {
  if (!document.startViewTransition || reducedMotion()) return update();
  const { ready, finished } = document.startViewTransition(() => flushSync(update));
  // Another change that comes right after cuts this one short, which is fine.
  ready.catch(() => {});
  finished.catch(() => {});
}
