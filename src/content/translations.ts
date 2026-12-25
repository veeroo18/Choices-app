import type { Translated } from './languages';
import type { Problem } from './problems';
import mr from './translations/mr.json';
import hi from './translations/hi.json';

/** The words of one choice, card or story. Everything else always comes from the English story. */
interface ChoiceText {
  label: string;
  result: string;
}
interface CardText {
  text: string;
  pause?: string;
  left: ChoiceText;
  right: ChoiceText;
}
export interface Translation {
  /** The version of the English story that this was made from. Any other version makes it out of date. */
  of: number;
  version: number;
  title: string;
  opening: string;
  cards: Record<string, CardText>;
  endings: Record<string, { title: string; text: string }>;
  takeaway: string;
}

/** By language, then by the id of the story. */
export type Translations = Partial<Record<Translated, Record<string, Translation>>>;

/** The stories that came with the app are all version 1. A release says the version of each story. */
export const versionOf = (story: Problem): number => (story as { version?: number }).version ?? 1;

export const TRANSLATIONS: Translations = { mr, hi };

const isText = (value: unknown) => typeof value === 'string' && value.trim() !== '';

/** True when every text of the story is there, for the version that is shown now. */
export function fits(story: Problem, translation: Translation | undefined): translation is Translation {
  try {
    return (
      translation !== undefined &&
      translation.of === versionOf(story) &&
      [translation.title, translation.opening, translation.takeaway].every(isText) &&
      Object.entries(story.cards).every(([id, card]) => {
        const { text, pause, left, right } = translation.cards[id];
        return (
          Boolean(card.pause) === isText(pause) && [text, left.label, left.result, right.label, right.result].every(isText)
        );
      }) &&
      Object.keys(story.endings).every((id) => {
        const { title, text } = translation.endings[id];
        return isText(title) && isText(text);
      })
    );
  } catch {
    // A part is missing.
    return false;
  }
}

/** The English story with its words replaced. Paths, skills, safer choices and sources stay as they are. */
export function translate(story: Problem, { title, opening, takeaway, cards, endings }: Translation): Problem {
  return {
    ...story,
    title,
    opening,
    takeaway,
    cards: Object.fromEntries(
      Object.entries(story.cards).map(([id, card]) => {
        const { text, pause, left, right } = cards[id];
        return [
          id,
          {
            ...card,
            text,
            ...(card.pause && { pause }),
            left: { ...card.left, label: left.label, result: left.result },
            right: { ...card.right, label: right.label, result: right.result },
          },
        ];
      }),
    ),
    endings: Object.fromEntries(
      Object.keys(story.endings).map((id) => [id, { title: endings[id].title, text: endings[id].text }]),
    ),
  };
}
