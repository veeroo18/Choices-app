import { useEffect, useMemo, useState } from 'react';
import { Pages } from './Pages';
import { Recognition, recognise, type Extra } from './recognition';
import { reduce, statusOf, type State } from './rules';
import { exampleTexts, finishReviews, hearAll, sampleExtra, sampleSeen, sampleState } from './sample';
import type { Dispatch } from './server';
import { ROLE } from './words';

/** The click-through version keeps everything in the browser. The real site keeps it on the server. */
const KEY = 'story-review-demo-5';

interface Saved {
  state: State;
  me: string;
  seen: Record<string, string[]>;
  extra: Extra;
}

const fresh = (): Saved => {
  const state = sampleState();
  return { state, me: 'admin', seen: sampleSeen(state), extra: sampleExtra() };
};

function load(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (saved?.state?.people) return saved;
  } catch {
    // Storage can be blocked. The examples then start afresh on every visit.
  }
  return fresh();
}

// This version is about the reviewers, so it opens there.
if (import.meta.env.MODE !== 'site' && !location.hash) location.replace('#reviewers');

export function Demo() {
  const [saved, setSaved] = useState(load);
  const [visit, setVisit] = useState(0);
  const { state, extra, seen } = saved;
  const recognition = useMemo(
    () => ({
      ...recognise(state, extra, seen),
      extra,
      change: (next: Partial<Extra>) => setSaved((s) => ({ ...s, extra: { ...s.extra, ...next } })),
      example: exampleTexts,
    }),
    [state, extra, seen],
  );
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
    <Recognition value={recognition}>
      <div className="demo">
        <p>
          <strong>Click-through version.</strong> The stories are real. The reviewers, their numbers and their comments are examples.
          Nothing here reaches the app.
        </p>
        <label htmlFor="me">View as</label>
        <select id="me" value={me.id} onChange={(e) => setSaved({ ...saved, me: e.target.value })}>
          {state.people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.role === 'admin' ? `${p.name} (admin)` : `${p.name}, ${ROLE[p.role].toLowerCase()}`}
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
    </Recognition>
  );
}
