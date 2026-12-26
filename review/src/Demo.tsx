import { useEffect, useState } from 'react';
import { Pages } from './Pages';
import { PlayerNotes } from './PlayerNotes';
import { RecognitionProvider } from './RecognitionProvider';
import { reduce, statusOf, type State } from './rules';
import { exampleNotes, exampleTexts, finishReviews, hearAll, sampleSeen, sampleState } from './sample';
import type { Dispatch, PlayerNote } from './server';
import { ROLE } from './words';

/** The click-through version keeps everything in the browser. The real site keeps it on the server. */
const KEY = 'story-review-demo-6';
const DRAFTS = `${KEY}-drafts`;

interface Saved {
  state: State;
  me: string;
  seen: Record<string, string[]>;
}

const fresh = (): Saved => {
  const state = sampleState();
  return { state, me: 'admin', seen: sampleSeen(state) };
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
  const [notes, setNotes] = useState(exampleNotes);
  /** Which notes were read, by the person and the number of the note. */
  const [read, setRead] = useState<string[]>([]);
  const { state } = saved;
  const me = state.people.find((p) => p.id === saved.me) ?? state.people[0];

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {
      // See load().
    }
  }, [saved]);

  const mark = (n: PlayerNote) => `${me.id} ${n.id}`;
  const playerNotes = {
    notes: notes.map((n) => ({ ...n, unread: n.unread && !read.includes(mark(n)) })),
    problem: '',
    markRead: (story: string) => setRead([...read, ...notes.filter((n) => n.story === story).map(mark)]),
    remove: (id: number) => setNotes(notes.filter((n) => n.id !== id)),
  };

  const dispatch: Dispatch = async (action) => {
    const next = reduce(state, action, me, new Date().toISOString());
    setSaved((s) => ({ ...s, state: next }));
    return next !== state;
  };
  return (
    <RecognitionProvider key={visit} {...{ state, dispatch }} example={exampleTexts} storageKey={DRAFTS}>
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
            setNotes(exampleNotes);
            setRead([]);
            try {
              localStorage.removeItem(DRAFTS);
            } catch {
              // See load().
            }
            setVisit(visit + 1);
          }}
        >
          Start over
        </button>
      </div>
      <PlayerNotes value={playerNotes}>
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
      </PlayerNotes>
    </RecognitionProvider>
  );
}
