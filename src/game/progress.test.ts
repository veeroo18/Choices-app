import { describe, expect, it } from 'vitest';
import { scenariosFor, SCENARIOS } from '../content/scenarios';
import { deckView, NEW_PROGRESS, reduce } from './progress';
import { AGE_GROUPS } from './types';

const deck = scenariosFor('8-16');
const [first, second] = deck;
const smartSide = (s: typeof first) => (s.left.smart ? 'left' : 'right');

describe('progress', () => {
  it('shows feedback after a choice, then the next card', () => {
    const chosen = reduce(NEW_PROGRESS, { type: 'choose', scenarioId: first.id, side: smartSide(first) });
    expect(deckView(chosen, deck)).toMatchObject({ reviewing: first, answered: 1, smart: 1 });

    const next = reduce(chosen, { type: 'next' });
    expect(deckView(next, deck)).toMatchObject({ reviewing: undefined, current: second });
  });

  it('keeps the first answer when a card is answered twice', () => {
    const once = reduce(NEW_PROGRESS, { type: 'choose', scenarioId: first.id, side: 'left' });
    expect(reduce(once, { type: 'choose', scenarioId: first.id, side: 'right' })).toBe(once);
  });

  it('restarts one deck without touching another', () => {
    const other = scenariosFor('41-75')[0];
    let progress = reduce(NEW_PROGRESS, { type: 'choose', scenarioId: first.id, side: 'left' });
    progress = reduce(progress, { type: 'choose', scenarioId: other.id, side: 'left' });
    progress = reduce(progress, { type: 'restart', scenarios: deck });
    expect(progress.answers).toEqual({ [other.id]: 'left' });
  });
});

describe('content', () => {
  it('has unique ids and complete cards for every age group', () => {
    expect(new Set(SCENARIOS.map((s) => s.id)).size).toBe(SCENARIOS.length);
    for (const group of AGE_GROUPS) expect(scenariosFor(group).length).toBeGreaterThan(0);
    for (const s of SCENARIOS) {
      expect(AGE_GROUPS).toContain(s.ageGroup);
      for (const text of [s.topic, s.situation, s.left.label, s.left.feedback, s.right.label, s.right.feedback]) {
        expect(text?.trim(), s.id).toBeTruthy();
      }
      expect(s.left.smart || s.right.smart, `${s.id} needs a smart option`).toBe(true);
    }
  });
});
