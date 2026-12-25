import type { Problem } from '../../src/content/problems';
import { FIRST_CARD } from '../../src/content/problems';

export interface Clip {
  id: string;
  text: string;
}

const sentence = (text: string) => (/[.!?]["'”’]?$/.test(text) ? text : `${text}.`);

/** What the voice reads, one file each. The server has the same list in `Input::clipsOf`. */
export function clipsOf(story: Problem): Clip[] {
  const say = (id: string, ...texts: string[]): Clip => ({ id, text: texts.map(sentence).join(' ') });
  const cards = Object.entries(story.cards).sort(([a], [b]) => (a === FIRST_CARD ? -1 : b === FIRST_CARD ? 1 : a < b ? -1 : 1));
  return [
    say('opening', story.title, story.opening),
    ...cards.flatMap(([id, card]) => [
      say(id, card.text, `${card.left.label}, or ${card.right.label}`),
      ...(card.pause ? [say(`${id}-pause`, card.pause)] : []),
      say(`${id}-left`, card.left.result),
      say(`${id}-right`, card.right.result),
    ]),
    ...Object.entries(story.endings).map(([id, ending]) => say(id, ending.title, ending.text, story.takeaway)),
  ];
}

export const clipName = (id: string) =>
  id === 'opening'
    ? 'Opening'
    : id.startsWith('ending-')
      ? `Ending ${id.slice(7)}`
      : `Card ${id.replace('-pause', ' pause').replace('-left', ' left').replace('-right', ' right')}`;

export const fileOf = (story: Problem, version: number, clip: string) => `${story.id}.v${version}.${clip}.mp3`;

export function readFileName(name: string): { storyId: string; version: number; clip: string } | null {
  const match = /^([a-z0-9-]+)\.v(\d+)\.([a-z0-9-]+)\.mp3$/.exec(name);
  return match && { storyId: match[1], version: Number(match[2]), clip: match[3] };
}
