import { useEffect } from 'react';
import { scenariosFor } from '../content/scenarios';
import { strings } from '../content/strings';
import { AGE_GROUPS } from '../game/types';
import type { ProgressStore } from '../storage/ProgressStore';
import { useProgress } from '../storage/useProgress';
import { Play } from './Play';

export function App({ store }: { store: ProgressStore }) {
  const { progress, dispatch, saveFailed } = useProgress(store);
  const ageGroup = progress?.ageGroup;

  useEffect(() => {
    document.documentElement.dataset.age = ageGroup ?? '';
  }, [ageGroup]);

  if (!progress) return null;

  return (
    <main className="screen">
      {ageGroup ? (
        <Play progress={progress} scenarios={scenariosFor(ageGroup)} dispatch={dispatch} />
      ) : (
        <div className="message">
          <h1>{strings.ageTitle}</h1>
          <p>{strings.ageSubtitle}</p>
          {AGE_GROUPS.map((group) => (
            <button key={group} onClick={() => dispatch({ type: 'pickAge', ageGroup: group })}>
              {strings.ageLabels[group]}
            </button>
          ))}
        </div>
      )}
      <footer>
        {strings.testVersion} · <a href="privacy.html">{strings.privacy}</a>
      </footer>
      {saveFailed && <p role="status">{strings.notSaved}</p>}
    </main>
  );
}
