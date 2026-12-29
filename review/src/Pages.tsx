import { useContext, useState, type ReactNode } from 'react';
import { Feedback } from './Feedback';
import { AddTranslations, TranslationPage } from './Languages';
import { lastUsed, listRoute, nextWaiting } from './list';
import { Menu, type PageLink } from './Menu';
import { Analytics } from './Analytics';
import { Certificate, PersonPage } from './PersonPage';
import { ModeSetting } from './Mode';
import { People, Record as RecordPage } from './People';
import { Release } from './Release';
import { Reviewers } from './Reviewers';
import { isExpert, TRANSLATED, translationOf, waitsFor, type Person, type State } from './rules';
import { Server, type Dispatch } from './server';
import { pathOf, useRoute } from './route';
import { StoryList } from './StoryList';
import { StoryPage } from './StoryPage';
import { WithTexts } from './Texts';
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

/** The pages of the review site, for the real one and the click-through version. */
export function Pages({ state, me, dispatch, seen, setSeen, shortcuts, account }: Props) {
  /** Someone who checks a language starts in the last one they used. */
  const home = listRoute(me.role === 'language-checker' ? (lastUsed().language ?? 'mr') : 'en');
  const full = useRoute() || home;
  const route = pathOf(full);
  const server = useContext(Server);
  const [welcomeDone, setWelcomeDone] = useState(false);
  const admin = me.role === 'admin';
  const story = route.startsWith('story-') ? state.stories.find((s) => s.id === route.slice(6)) : undefined;
  /** `#language-mr` is a list, and `#mr-` with the id of a story is one translation. */
  const language = TRANSLATED.find((l) => route === `language-${l}` || route.startsWith(`${l}-`));
  const translated = language && state.stories.find((s) => route === `${language}-${s.id}` && translationOf(state, language, s.id));
  const person = state.people.find((p) => route === `person-${p.id}` || route === `certificate-${p.id}`);
  const writing = route === 'write' || route.startsWith('write-');
  const page = story || language || route === home ? 'stories' : person ? (person === me ? `person-${me.id}` : 'reviewers') : writing ? (admin ? 'reviewers' : 'write') : route;
  const waiting = new Set(story ? state.stories.filter((s) => waitsFor(state, s, me)).map((s) => s.id) : []);
  const seenKey = `${me.id} ${story?.id}`;
  const links: PageLink[] = (
    [
      [home, 'Stories', true],
      ['release', 'Release', admin],
      ['write', 'Write', isExpert(me)],
      ['reviewers', 'Reviewers', true],
      ['feedback', 'Feedback', true],
      ['record', 'Record', true],
      ['analytics', 'Analytics', admin && Boolean(server)],
      [`person-${me.id}`, 'My page', !admin, true],
      ['welcome', 'How it works', !admin, true],
    ] as [to: string, label: string, show: boolean, own?: boolean][]
  )
    .filter(([, , show]) => show)
    .map(([to, label, , own]) => ({
      to,
      label,
      own,
      current: to === home ? page === 'stories' : page === to || (page === 'people' && to === 'reviewers'),
    }));
  return (
    <>
      <header className="site">
        <a href={`#${home}`} className="name">
          Story review
        </a>
        <Menu links={links} account={account} />
        <nav aria-label="Main">
          {links
            .filter((l) => l.to !== 'welcome')
            .map(({ to, label, current }) => (
              <a key={to} href={`#${to}`} aria-current={current ? 'page' : undefined}>
                {label}
              </a>
            ))}
        </nav>
        {account}
      </header>
      {route === 'welcome' || (route === home && !welcomeDone && needsWelcome(state, me)) ? (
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
        <WithTexts key={route} id={translated.id} state={state}>
          {(full) => (
            <TranslationPage original={full.stories.find((s) => s.id === translated.id)!} state={full} {...{ language, me, dispatch }} />
          )}
        </WithTexts>
      ) : language ? (
        <StoryList key={language} route={full} {...{ language, state, me }}>
          {admin && server && <AddTranslations {...{ language, dispatch }} />}
        </StoryList>
      ) : story ? (
        <WithTexts key={story.id} id={story.id} state={state}>
          {(full) => (
            <StoryPage
              original={full.stories.find((s) => s.id === story.id)!}
              state={full}
              me={me}
              dispatch={dispatch}
              seen={seen[seenKey] ?? []}
              onSeen={(endings) => {
                const before = seen[seenKey] ?? [];
                const more = endings.filter((e) => !before.includes(e));
                if (more.length) setSeen({ ...seen, [seenKey]: [...before, ...more] });
              }}
              next={nextWaiting(story.id, 'en', (id) => waiting.has(id)) ?? [...waiting].find((id) => id !== story.id)}
            />
          )}
        </WithTexts>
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
        <StoryList key="en" language="en" route={full} {...{ state, me }} />
      )}
      <footer className="page site-end no-print">
        <ModeSetting />
        {!admin && (
          <a className="quiet" href="#welcome">
            How it works
          </a>
        )}
      </footer>
    </>
  );
}
