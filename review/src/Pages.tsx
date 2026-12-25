import { useEffect, useState, type ReactNode } from 'react';
import type { AgeSet } from '../../src/content/problems';
import { Feedback } from './Feedback';
import { People, Record as RecordPage } from './People';
import { Release } from './Release';
import { waitsFor, type Person, type State } from './rules';
import type { Dispatch } from './server';
import { Stories, type Filter } from './Stories';
import { StoryPage } from './StoryPage';

interface Props {
  state: State;
  me: Person;
  dispatch: Dispatch;
  /** The endings each person has reached, by person and story. */
  seen: Record<string, string[]>;
  setSeen: (seen: Record<string, string[]>) => void;
  /** Extra buttons on the release page. */
  shortcuts?: ReactNode;
  /** Beside the page links. */
  account?: ReactNode;
}

const readHash = () => decodeURIComponent(location.hash.slice(1)) || 'stories';

export function useRoute() {
  const [route, setRoute] = useState(readHash);
  useEffect(() => {
    const onHash = () => {
      setRoute(readHash());
      scrollTo(0, 0);
    };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);
  return route;
}

/** The pages of the review site, for the real one and the click-through version. */
export function Pages({ state, me, dispatch, seen, setSeen, shortcuts, account }: Props) {
  const route = useRoute();
  const admin = me.role === 'admin';
  const [filter, setFilter] = useState<Filter>(admin ? 'all' : 'mine');
  const [age, setAge] = useState<AgeSet | 'all'>('all');
  const story = route.startsWith('story-') ? state.stories.find((s) => s.id === route.slice(6)) : undefined;
  const page = story ? 'stories' : route;
  const seenKey = `${me.id} ${story?.id}`;
  const links: [string, string][] = [
    ['stories', 'Stories'],
    ...(admin ? ([['release', 'Release'], ['people', 'People']] as [string, string][]) : []),
    ['feedback', 'Feedback'],
    ['record', 'Record'],
  ];
  return (
    <>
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
        {account}
      </header>
      {story ? (
        <StoryPage
          key={story.id}
          original={story}
          state={state}
          me={me}
          dispatch={dispatch}
          seen={seen[seenKey] ?? []}
          onSeen={(ending) => {
            const before = seen[seenKey] ?? [];
            if (!before.includes(ending)) setSeen({ ...seen, [seenKey]: [...before, ending] });
          }}
          next={state.stories.find((s) => s.id !== story.id && waitsFor(state, s, me))}
        />
      ) : page === 'release' && admin ? (
        <Release state={state} dispatch={dispatch}>
          {shortcuts}
        </Release>
      ) : page === 'people' && admin ? (
        <People state={state} dispatch={dispatch} />
      ) : page === 'feedback' ? (
        <Feedback state={state} me={me} dispatch={dispatch} />
      ) : page === 'record' ? (
        <RecordPage state={state} />
      ) : (
        <Stories {...{ state, me, filter, age, setFilter, setAge, dispatch }} />
      )}
    </>
  );
}
