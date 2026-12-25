import type { AgeGroup, Scenario, Side } from './types';

/** Everything the app remembers about the player. */
export interface Progress {
  ageGroup: AgeGroup | null;
  /** The side chosen for each answered scenario, by scenario id. */
  answers: Record<string, Side>;
  /** The scenario whose feedback is on screen. */
  reviewing: string | null;
}

export const NEW_PROGRESS: Progress = { ageGroup: null, answers: {}, reviewing: null };

export type Action =
  | { type: 'pickAge'; ageGroup: AgeGroup }
  | { type: 'changeAge' }
  | { type: 'choose'; scenarioId: string; side: Side }
  | { type: 'next' }
  | { type: 'restart'; scenarios: Scenario[] };

export function reduce(progress: Progress, action: Action): Progress {
  switch (action.type) {
    case 'pickAge':
      return { ...progress, ageGroup: action.ageGroup, reviewing: null };
    case 'changeAge':
      return { ...progress, ageGroup: null, reviewing: null };
    case 'choose':
      if (action.scenarioId in progress.answers) return progress;
      return {
        ...progress,
        answers: { ...progress.answers, [action.scenarioId]: action.side },
        reviewing: action.scenarioId,
      };
    case 'next':
      return { ...progress, reviewing: null };
    case 'restart': {
      const answers = { ...progress.answers };
      for (const { id } of action.scenarios) delete answers[id];
      return { ...progress, answers, reviewing: null };
    }
  }
}

/** Works out what to show from the saved answers, so adding cards later never breaks a save. */
export function deckView(progress: Progress, scenarios: Scenario[]) {
  const answered = scenarios.filter((s) => s.id in progress.answers);
  return {
    total: scenarios.length,
    answered: answered.length,
    smart: answered.filter((s) => s[progress.answers[s.id]].smart).length,
    reviewing: answered.find((s) => s.id === progress.reviewing),
    current: scenarios.find((s) => !(s.id in progress.answers)),
  };
}
