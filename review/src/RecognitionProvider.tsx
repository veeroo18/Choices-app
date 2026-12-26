import { useMemo, useState, type ReactNode } from 'react';
import { Recognition, recognise, type Draft, type RecognitionTools } from './recognition';
import type { State } from './rules';

interface Props extends Pick<RecognitionTools, 'dispatch' | 'example'> {
  state: State;
  /** Where the browser keeps unfinished stories. */
  storageKey: string;
  children: ReactNode;
}

function load(key: string): Draft[] {
  try {
    const drafts = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(drafts) ? drafts : [];
  } catch {
    return [];
  }
}

export function RecognitionProvider({ state, dispatch, example, storageKey, children }: Props) {
  const [drafts, setDraftsState] = useState(() => load(storageKey));
  const worked = useMemo(() => recognise(state), [state]);
  const setDrafts = (next: Draft[]) => {
    setDraftsState(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Storage can be blocked. The draft is then gone after a reload.
    }
  };
  return <Recognition value={{ ...worked, dispatch, example, drafts, setDrafts }}>{children}</Recognition>;
}
