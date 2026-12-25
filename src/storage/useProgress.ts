import { useEffect, useReducer, useState } from 'react';
import { deviceLanguage } from '../content/languages';
import { NEW_PROGRESS, reduce, withDefaults, type Action, type Progress } from '../game/progress';
import type { ProgressStore } from './ProgressStore';

type State = Progress | null;

function reducer(state: State, action: Action | { type: 'loaded'; progress: Progress }): State {
  if (action.type === 'loaded') return action.progress;
  return state && reduce(state, action);
}

/** Progress that survives closing the app. It is null until the saved copy has loaded. */
export function useProgress(store: ProgressStore) {
  const [progress, dispatch] = useReducer(reducer, null);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    let active = true;
    store
      .load()
      .catch(() => {
        setSaveFailed(true);
        return undefined;
      })
      .then((saved) => {
        if (active) dispatch({ type: 'loaded', progress: saved ? withDefaults(saved) : { ...NEW_PROGRESS, language: deviceLanguage() } });
      });
    return () => {
      active = false;
    };
  }, [store]);

  useEffect(() => {
    if (progress) store.save(progress).then(() => setSaveFailed(false), () => setSaveFailed(true));
  }, [store, progress]);

  return { progress, dispatch: dispatch as (action: Action) => void, saveFailed };
}
