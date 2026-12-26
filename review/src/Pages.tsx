import { useContext, useEffect, useState, type ReactNode } from 'react';
import type { AgeSet } from '../../src/content/problems';
import { Feedback } from './Feedback';
import { TranslationList, TranslationPage } from './Languages';
import { Analytics } from './Analytics';
import { Certificate, PersonPage } from './PersonPage';
import { ModeSetting } from './Mode';
import { People, Record as RecordPage } from './People';
import { Recognition } from './recognition';
import { Release } from './Release';
import { Reviewers } from './Reviewers';
import { isExpert, TRANSLATED, translationOf, waitsFor, type Person, type State } from './rules';
import { Server, type Dispatch } from './server';
import { Stories, type Filter } from './Stories';
import { StoryPage } from './StoryPage';
import { needsWelcome, Welcome } from './Welcome';
import { Write } from './Write';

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
  const recognition = useContext(Recognition);
  const server = useContext(Server);
  const [welcomeDone, setWelcomeDone] = useState(false);
  const admin = me.role === 'admin';
  const [filter, setFilter] = useState<Filter>(isExpert(me) ? 'mine' : 'all');
  const [age, setAge] = useState<AgeSet | 'all'>('all');
  const story = route.startsWith('story-') ? state.stories.find((s) => s.id === route.slice(6)) : undefined;
  /** `#language-mr` is a list, and `#mr-` with the id of a story is one translation. */
  const language = TRANSLATED.find((l) => route === `language-${l}` || route.startsWith(`${l}-`));
  const translated = language && state.stories.find((s) => route === `${language}-${s.id}` && translationOf(state, language, s.id));
  const person = state.people.find((p) => route === `person-${p.id}` || route === `certificate-${p.id}`);
  const writing = route === 'write' || route.startsWith('write-');
  const page = story || language ? 'stories' : person ? (person === me ? 'me' : 'reviewers') : writing ? (admin ? 'reviewers' : 'write') : route;
  const seenKey = `${me.id} ${story?.id}`;
  const links: [string, string][] = [
    ['stories', 'Stories'],
    ...(admin ? ([['release', 'Release']] as [string, string][]) : []),
    ['reviewers', 'Reviewers'],
    ...(isExpert(me) ? ([['write', 'Write']] as [string, string][]) : []),
    ['feedback', 'Feedback'],
    ['record', 'Record'],
    ...(admin && server ? ([['analytics', 'Analytics']] as [string, string][]) : []),
  ];
  return (
    <>
      <header className="site">
        <a href="#stories" className="name">
          Story review
        </a>
        <nav aria-label="Main">
          {links.map(([to, label]) => (
            <a key={to} href={`#${to}`} aria-current={page === to || (page === 'people' && to === 'reviewers') ? 'page' : undefined}>
              {label}
            </a>
          ))}
        </nav>
        {!admin && (
          <a className="account" href={`#person-${me.id}`} aria-current={page === 'me' ? 'page' : undefined}>
            My page
          </a>
        )}
        {account}
      </header>
      {route === 'welcome' || (route === 'stories' && !welcomeDone && needsWelcome(state, me)) ? (
        <Welcome {...{ me, state }} onDone={() => setWelcomeDone(true)} />
      ) : person && route.startsWith('certificate-') ? (
        <Certificate person={person} me={me} />
      ) : person ? (
        <PersonPage key={person.id} {...{ person, me, state }} />
      ) : writing ? (
        <Write key={route} {...{ route, me, state }} />
      ) : route === 'reviewers' ? (
        <Reviewers {...{ me, state }} />
      ) : language && translated ? (
        <TranslationPage key={route} original={translated} {...{ language, state, me, dispatch }} />
      ) : language ? (
        <TranslationList key={language} {...{ language, state, me, dispatch }} />
      ) : story ? (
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
          next={
            recognition.set(me).find((s) => !s.done && s.story !== story)?.story ??
            state.stories.find((s) => s.id !== story.id && waitsFor(state, s, me))
          }
        />
      ) : page === 'release' && admin ? (
        <Release state={state} dispatch={dispatch}>
          {shortcuts}
        </Release>
      ) : page === 'people' && admin ? (
        <People state={state} dispatch={dispatch} />
      ) : page === 'analytics' && admin && server ? (
        <Analytics state={state} />
      ) : page === 'feedback' ? (
        <Feedback state={state} me={me} dispatch={dispatch} />
      ) : page === 'record' ? (
        <RecordPage state={state} />
      ) : (
        <Stories {...{ state, me, filter, age, setFilter, setAge, dispatch }} />
      )}
      <ModeSetting />
    </>
  );
}
