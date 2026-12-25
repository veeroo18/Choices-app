import { useEffect, useState } from 'react';
import { Pages } from './Pages';
import { reduce, statusOf, type State } from './rules';
import { finishReviews, hearAll, sampleState } from './sample';
import type { Dispatch } from './server';

/** The click-through version keeps everything in the browser. The real site keeps it on the server. */
const KEY = 'story-review-demo-4';

interface Saved {
  state: State;
  me: string;
  seen: Record<string, string[]>;
}

const fresh = (): Saved => ({ state: sampleState(), me: 'admin', seen: {} });

function load(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (saved?.state?.people) return saved;
  } catch {
    // Storage can be blocked. The examples then start afresh on every visit.
  }
  return fresh();
}

export function Demo() {
  const [saved, setSaved] = useState(load);
  const [visit, setVisit] = useState(0);
  const { state } = saved;
  const me = state.people.find((p) => p.id === saved.me) ?? state.people[0];

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {
      // See load().
    }
  }, [saved]);

  const dispatch: Dispatch = async (action) => {
    const next = reduce(state, action, me, new Date().toISOString());
    setSaved((s) => ({ ...s, state: next }));
    return next !== state;
  };
  return (
    <>
      <div className="demo">
        <p>
          <strong>Click-through version.</strong> The stories are real. The reviewers and their comments are examples.
          Nothing here reaches the app.
        </p>
        <label htmlFor="me">View as</label>
        <select id="me" value={me.id} onChange={(e) => setSaved({ ...saved, me: e.target.value })}>
          {state.people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.role === 'admin' ? `${p.name} (admin)` : p.name}
            </option>
          ))}
        </select>
        <button
          onClick={() => {
            setSaved(fresh());
            setVisit(visit + 1);
          }}
        >
          Start over
        </button>
      </div>
      <Pages
        key={`${me.id} ${visit}`}
        {...{ state, me, dispatch }}
        seen={saved.seen}
        setSeen={(seen) => setSaved((s) => ({ ...s, seen }))}
        shortcuts={
          <section className="settings">
            <h2>Example shortcuts</h2>
            <p>Only in this click-through version, so that you can try the release without reviewing 48 stories.</p>
            <div className="row">
              <button className="outline" onClick={() => setSaved({ ...saved, state: finishReviews(state) })}>
                Finish all reviews
              </button>
              <button
                className="outline"
                disabled={!state.stories.some((s) => statusOf(state, s) === 'listen')}
                onClick={() => setSaved({ ...saved, state: hearAll(state) })}
              >
                Accept all recordings
              </button>
            </div>
          </section>
        }
      />
    </>
  );
}
