import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { AgeSet } from '../../src/content/problems';
import '../../src/kit/tokens.css';
import '../../src/kit/scenes.css';
import '../../src/ui/fonts.css';
import '../../src/ui/themes.css';
import './review.css';
import { People, Record as RecordPage } from './People';
import { Release } from './Release';
import { reduce, waitsFor, type Action, type State } from './rules';
import { sampleState, STORIES } from './sample';
import { Stories, type Filter } from './Stories';
import { StoryPage } from './StoryPage';

/** This click-through version keeps everything in the browser. The real one keeps it on the server. */
const KEY = 'story-review-demo-1';

interface Saved {
  state: State;
  me: string;
  /** The endings each person has reached, by person and story. */
  seen: Record<string, string[]>;
}

function load(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (saved?.state?.people) return saved;
  } catch {
    // Storage can be blocked. The examples then start afresh on every visit.
  }
  return { state: sampleState(), me: 'admin', seen: {} };
}

const readHash = () => decodeURIComponent(location.hash.slice(1)) || 'stories';

function App() {
  const [saved, setSaved] = useState(load);
  const [route, setRoute] = useState(readHash);
  const [filter, setFilter] = useState<Filter>('all');
  const [age, setAge] = useState<AgeSet | 'all'>('all');
  const { state, seen } = saved;
  const me = state.people.find((p) => p.id === saved.me) ?? state.people[0];

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {
      // See load().
    }
  }, [saved]);
  useEffect(() => {
    const onHash = () => {
      setRoute(readHash());
      scrollTo(0, 0);
    };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);

  const dispatch = (action: Action) => {
    const at = new Date().toISOString();
    setSaved((s) => ({ ...s, state: reduce(s.state, action, me, at) }));
  };
  const story = route.startsWith('story-') ? STORIES.find((s) => s.id === route.slice(6)) : undefined;
  const admin = me.role === 'admin';
  const page = story ? 'stories' : route;
  const seenKey = `${me.id} ${story?.id}`;
  const links: [string, string][] = [
    ['stories', 'Stories'],
    ...(admin ? ([['release', 'Release'], ['people', 'People']] as [string, string][]) : []),
    ['record', 'Record'],
  ];

  return (
    <>
      <div className="demo">
        <p>
          <strong>Click-through version.</strong> The stories are real. The reviewers and their comments are examples.
          Nothing here reaches the app.
        </p>
        <label htmlFor="me">View as</label>
        <select
          id="me"
          value={me.id}
          onChange={(e) => {
            const next = state.people.find((p) => p.id === e.target.value)!;
            setSaved({ ...saved, me: next.id });
            setFilter(next.role === 'admin' ? 'all' : 'mine');
          }}
        >
          {state.people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.role === 'admin' ? `${p.name} (admin)` : p.name}
            </option>
          ))}
        </select>
        <button
          onClick={() => {
            setSaved({ state: sampleState(), me: 'admin', seen: {} });
            setFilter('all');
            setAge('all');
          }}
        >
          Start over
        </button>
      </div>
      <header className="site">
        <a href="#stories" className="name">
          Story review
        </a>
        <nav aria-label="Main">
          {links.map(([to, label]) => (
            <a key={to} href={`#${to}`} aria-current={page === to ? 'page' : undefined}>
              {label}
            </a>
          ))}
        </nav>
      </header>
      {story ? (
        <StoryPage
          key={`${story.id} ${me.id}`}
          original={story}
          state={state}
          me={me}
          dispatch={dispatch}
          seen={seen[seenKey] ?? []}
          onSeen={(ending) =>
            setSaved((s) => {
              const before = s.seen[seenKey] ?? [];
              return before.includes(ending) ? s : { ...s, seen: { ...s.seen, [seenKey]: [...before, ending] } };
            })
          }
          next={STORIES.find((s) => s.id !== story.id && waitsFor(state, s, me))}
        />
      ) : page === 'release' && admin ? (
        <Release state={state} me={me} dispatch={dispatch} />
      ) : page === 'people' && admin ? (
        <People state={state} dispatch={dispatch} />
      ) : page === 'record' ? (
        <RecordPage state={state} />
      ) : (
        <Stories {...{ state, me, filter, age, setFilter, setAge }} />
      )}
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
