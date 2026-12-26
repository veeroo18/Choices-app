import type { Language } from '../content/languages';
import type { AgeSet } from '../content/problems';
import { RELEASES } from '../storage/releases';

/** The same as `KINDS` and `NOTE_LENGTH` in `review/server/lib/PlayerFeedback.php`. */
export const KINDS = ['real', 'confusing', 'wrong'] as const;
export type Kind = (typeof KINDS)[number];
export const NOTE_LENGTH = 300;

export interface StoryFeedback {
  age: AgeSet;
  story: string;
  version: number;
  language: Language;
  kinds: Kind[];
  note: string;
}

/** Only for adults, and only when they press Send. It holds nothing about the player but the age group. */
export async function sendFeedback(feedback: StoryFeedback): Promise<boolean> {
  try {
    const answer = await fetch(`${RELEASES}feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(feedback),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    return answer.ok;
  } catch {
    return false;
  }
}
