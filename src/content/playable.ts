import { AGE_SETS, FIRST_CARD, HELPLINES, MAX_SWIPES, SKILLS, SUBJECTS, type Problem } from './problems';

const has = (list: readonly unknown[], value: unknown) => list.includes(value);
const isText = (value: unknown) => typeof value === 'string' && value.trim() !== '';

/**
 * True when this version of the app can show a downloaded story to its end. A newer release may
 * hold stories for subjects or ages that this version does not know.
 */
export function isPlayable(story: Problem): boolean {
  /** Every path must end at an ending within the five swipes. */
  const ends = (id: string, swipes: number): boolean => {
    if (Object.hasOwn(story.endings, id)) return isText(story.endings[id].title) && isText(story.endings[id].text);
    if (!Object.hasOwn(story.cards, id)) return false;
    const card = story.cards[id];
    const used = swipes + (card.pause ? 2 : 1);
    return (
      used <= MAX_SWIPES &&
      has(SKILLS, card.skill) &&
      isText(card.text) &&
      [card.left, card.right].every((c) => isText(c.label) && isText(c.result) && ends(c.next, used))
    );
  };
  try {
    return (
      isText(story.id) &&
      has(AGE_SETS, story.ageSet) &&
      has(SUBJECTS, story.subject) &&
      [story.title, story.opening, story.takeaway].every(isText) &&
      (story.source === undefined || (isText(story.source.title) && story.source.url.startsWith('https://'))) &&
      (story.help === undefined || story.help.every((line) => Object.hasOwn(HELPLINES, line))) &&
      Object.hasOwn(story.cards, FIRST_CARD) &&
      ends(FIRST_CARD, 0)
    );
  } catch {
    // A part is missing.
    return false;
  }
}
