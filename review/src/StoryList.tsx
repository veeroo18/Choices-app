import { useContext, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { LANGUAGE_NAMES } from '../../src/content/languages';
import { AGE_SETS } from '../../src/content/problems';
import { typeset } from '../../src/content/typography';
import { Icon } from '../../src/ui/icons';
import { Picture } from '../../src/ui/Picture';
import {
  activeFilters,
  addressOf,
  fits,
  found,
  filtersFrom,
  hasState,
  keepLast,
  lastUsed,
  leaveList,
  monthName,
  monthToPrepare,
  NEW,
  outsideAges,
  placeInList,
  REVIEWED,
  rowsOf,
  statesOf,
  stateName,
  STEP,
  SUBJECTS,
  type Filters,
  type ListLanguage,
  type Row,
} from './list';
import { NewBadge, useUnread } from './PlayerNotes';
import { Recognition } from './recognition';
import { replaceRoute, useSheet } from './route';
import { canGoLive, isExpert, LANGUAGE, textOf, TRANSLATED, type Person, type State } from './rules';
import { Sheet } from './Sheet';
import { AGE, SUBJECT } from './words';

const short = (age: string) => age.replace('-', '–');

interface Props {
  language: ListLanguage;
  /** With the filters, as they are in the address. */
  route: string;
  state: State;
  me: Person;
  /** Below the list. */
  children?: ReactNode;
}

/** Finding a story, in English or in a translation. */
export function StoryList({ language, route, state, me, children }: Props) {
  const unread = useUnread();
  const rows = useMemo(() => rowsOf(state, me, language, unread), [state, me, language, unread]);
  const admin = me.role === 'admin';
  /** Someone who checks a language has no work in the English list. */
  const canHaveWork = language !== 'en' || admin || isExpert(me);
  const usual: Filters['view'] = canHaveWork && (!admin || rows.some((r) => r.yours)) ? 'you' : 'all';
  const asked = filtersFrom(route, language, { view: usual, age: lastUsed().age ?? 'all' });
  const filters: Filters = canHaveWork ? asked : { ...asked, view: 'all' };
  const { view, age, month } = filters;
  const list = found(rows, filters);
  const shown = list.slice(0, filters.shown);
  const active = activeFilters(filters);
  const sheet = useSheet();
  const items = useRef<HTMLDivElement>(null);
  const rowLink = (id: string) => items.current?.querySelector<HTMLElement>(`[data-story="${id}"]`);

  const change = (some: Partial<Filters>) => {
    const next = { ...filters, shown: STEP, ...some };
    keepLast({ age: next.age, language });
    replaceRoute(addressOf(language, next));
  };

  // Back from a story, the list is where it was left.
  useLayoutEffect(() => {
    keepLast({ age, language });
    const place = placeInList();
    if (place?.address !== `#${route}`) return;
    scrollTo(0, place.top);
    const link = rowLink(place.opened);
    link?.focus({ preventScroll: true });
    const at = link?.getBoundingClientRect();
    if (link && at && (at.top < 120 || at.bottom > innerHeight)) link.scrollIntoView({ block: 'center' });
    // Only at the start.
  }, []);

  const leave = (opened: string) => {
    const address = addressOf(language, filters);
    history.replaceState(null, '', address);
    // The address comes back decoded.
    leaveList({ address: decodeURIComponent(address), language, order: list.filter((r) => r.status !== 'missing').map((r) => r.story.id), opened, top: scrollY });
  };
  const openStory = (id: string) => ({ href: language === 'en' ? `#story-${id}` : `#${language}-${id}`, onClick: () => leave(id) });

  const noun = language === 'en' ? ['story', 'stories'] : ['translation', 'translations'];
  const fresh = language === 'en' ? rows.reduce((n, r) => n + r.fresh, 0) : 0;
  const clear = () => change({ states: [], subjects: [], month: null });
  const chips: [string, Partial<Filters>][] = [
    ...filters.states.map((s): [string, Partial<Filters>] => [stateName(language, s), { states: filters.states.filter((x) => x !== s) }]),
    ...filters.subjects.map((s): [string, Partial<Filters>] => [SUBJECT[s], { subjects: filters.subjects.filter((x) => x !== s) }]),
    ...(month === null ? [] : [[monthName(state, month), { month: null }] as [string, Partial<Filters>]]),
  ];
  const months = [...new Set(shown.map((r) => r.month))];
  const options = (place: string) => <Options {...{ place, language, state, me, rows, filters, change }} />;

  return (
    <div className="list" data-age={age === 'all' ? '18-40' : age}>
      <div className="page">
        <nav className="languages" aria-label="Language of the stories">
          {(['en', ...TRANSLATED] as const).map((l) => (
            <a
              key={l}
              lang={l}
              // The age, subject and month stay. The states of a translation are others.
              href={addressOf(l, { ...filters, view: undefined, states: [], shown: STEP })}
              aria-current={l === language ? 'page' : undefined}
            >
              {LANGUAGE_NAMES[l]}
            </a>
          ))}
        </nav>
      </div>
      <div className="stick">
        <div className="page">
          <div className="ages" role="group" aria-label="Age group">
            {(['all', ...AGE_SETS] as const).map((a) => (
              <button
                key={a}
                aria-pressed={a === age}
                aria-label={a === 'all' ? 'All ages' : AGE[a]}
                onClick={() => change({ age: a })}
              >
                {a === 'all' ? 'All' : short(a)}
              </button>
            ))}
          </div>
          <div className="pick">
            {canHaveWork && (
              <div className="views" role="group" aria-label="Which stories">
                {(['you', 'all'] as const).map((v) => (
                  <button key={v} aria-pressed={v === view} onClick={() => change({ view: v, states: [] })}>
                    {v === 'you' ? 'For you' : 'All'}
                  </button>
                ))}
              </div>
            )}
            <button className="outline open-filters" aria-haspopup="dialog" onClick={sheet.show}>
              <Icon name="settings" />
              Filters
              {active > 0 && <span className="count">{active}</span>}
            </button>
          </div>
        </div>
      </div>
      <main className="page list-columns">
        <aside aria-label="Filters">
          {options('side')}
          {active > 0 && (
            <button className="quiet" onClick={clear}>
              Clear filters
            </button>
          )}
        </aside>
        <div ref={items}>
          {chips.length > 0 && (
            <div className="chosen">
              {chips.map(([label, without]) => (
                <button key={label} aria-label={`Remove ${label}`} onClick={() => change(without)}>
                  <span>
                    {label}
                    <Icon name="close" />
                  </span>
                </button>
              ))}
              <button className="quiet" onClick={clear}>
                Clear all
              </button>
            </div>
          )}
          <div className="list-head">
            <h1 aria-live="polite">
              {list.length} {noun[list.length === 1 ? 0 : 1]}
              {view === 'you' && ' for you'}
            </h1>
            {fresh > 0 && !filters.states.includes(NEW) && (
              <a className="fresh" href={addressOf('en', { view: 'all', age: 'all', states: [NEW] })}>
                <span className="new-badge">{fresh} new</span>
                feedback
              </a>
            )}
          </div>
          {language === 'en' && view === 'you' && active === 0 && (admin ? <MonthLine state={state} /> : <NextUp {...{ state, me, age }} open={openStory} />)}
          {months.map((m) => (
            <section key={m}>
              <h2>{monthName(state, m)}</h2>
              <ul className="rows">
                {shown
                  .filter((r) => r.month === m)
                  .map((r) => (
                    <StoryRow key={r.story.id} row={r} {...{ language, state }} link={openStory(r.story.id)} waiting={view === 'you'} />
                  ))}
              </ul>
            </section>
          ))}
          {list.length === 0 && <Nothing {...{ language, me, filters, rows, clear, change }} />}
          {list.length > 0 && (
            <div className="more">
              {list.length > shown.length && (
                <button
                  className="outline"
                  onClick={() => {
                    const first = list[shown.length].story.id;
                    change({ shown: filters.shown + STEP });
                    requestAnimationFrame(() => rowLink(first)?.focus({ preventScroll: true }));
                  }}
                >
                  Show {Math.min(STEP, list.length - shown.length)} more
                </button>
              )}
              <p>
                {shown.length} of {list.length}
              </p>
            </div>
          )}
        </div>
      </main>
      {children && <div className="page list-end">{children}</div>}
      {sheet.open && (
        <Sheet
          title="Filters"
          from="below"
          sheet={sheet}
          foot={
            <>
              <button className="quiet" disabled={!active} onClick={clear}>
                Clear
              </button>
              <button className="main" onClick={sheet.hide}>
                Show {list.length}
              </button>
            </>
          }
        >
          {options('sheet')}
        </Sheet>
      )}
    </div>
  );
}

interface RowProps {
  row: Row;
  language: ListLanguage;
  state: State;
  link: { href: string; onClick: () => void };
  /** In the list of someone's own work the number of approvals says more than the state. */
  waiting: boolean;
}

function StoryRow({ row, language, state, link, waiting }: RowProps) {
  const { story, title, status, approved, fresh } = row;
  const inside = (
    <>
      <span data-age={story.ageSet}>
        <Picture age={story.ageSet} storyId={story.id} subject={story.subject} at="cover" />
      </span>
      <span>
        <strong lang={status === 'missing' ? 'en' : language}>{typeset(title)}</strong>
        <small>
          {short(story.ageSet)} · {SUBJECT[story.subject]}
          {language !== 'en' && status !== 'missing' && ` · ${typeset(textOf(state, story).title)}`}
        </small>
        <span className="marks">
          <span className="dot" data-status={status}>
            {waiting && approved ? `${approved.given} of ${approved.needed} approved` : stateName(language, status)}
          </span>
          {fresh > 0 && <NewBadge n={fresh} />}
        </span>
      </span>
    </>
  );
  return (
    <li>
      {status === 'missing' ? (
        <div className="story-row">{inside}</div>
      ) : (
        <a className="story-row" data-story={story.id} {...link}>
          {inside}
        </a>
      )}
    </li>
  );
}

/** The one thing to do next. Three stories make a set, enough for a tea break. */
function NextUp({ state, me, age, open }: { state: State; me: Person; age: Filters['age']; open: (id: string) => object }) {
  const set = useContext(Recognition).set(me, age);
  const next = set.find((s) => !s.done)?.story;
  if (!next) return null;
  const done = set.filter((s) => s.done).length;
  return (
    <a className="next-up" {...open(next.id)}>
      <span data-age={next.ageSet}>
        <Picture age={next.ageSet} storyId={next.id} subject={next.subject} at="cover" />
      </span>
      <span>
        <small>{done ? `Tea break: ${done} of ${set.length} done` : 'Next for you'}</small>
        <strong>{typeset(textOf(state, next).title)}</strong>
        <span className="main">
          Review this story
          <Icon name="right" />
        </span>
      </span>
    </a>
  );
}

function MonthLine({ state }: { state: State }) {
  const month = monthToPrepare(state);
  if (!month) return null;
  const stories = state.stories.filter((s) => state.months[month - 1].includes(s.id));
  return (
    <p className="list-line">
      <span>
        Month {month}: {stories.filter((s) => canGoLive(state, s)).length} of {stories.length} ready
      </span>
      <a href="#release">Release</a>
    </p>
  );
}

interface NothingProps {
  language: ListLanguage;
  me: Person;
  filters: Filters;
  rows: Row[];
  clear: () => void;
  change: (some: Partial<Filters>) => void;
}

/** Says why the list is empty, with the way on. */
function Nothing({ language, me, filters, rows, clear, change }: NothingProps) {
  const { age, view } = filters;
  if (activeFilters(filters))
    return (
      <div className="nothing">
        <p>No stories match.</p>
        <button className="outline" onClick={clear}>
          Clear filters
        </button>
      </div>
    );
  if (view === 'all') return <p className="nothing">There are no stories here yet.</p>;
  const outside = language === 'en' && outsideAges(me, age);
  const elsewhere = age !== 'all' && rows.some((r) => r.yours);
  const all = () => change({ view: 'all' });
  return (
    <div className="nothing">
      <p>{outside ? 'You review ages 8 to 17.' : elsewhere ? 'Nothing waits for you at this age.' : 'Nothing is waiting for you. Thank you.'}</p>
      {elsewhere && !outside && (
        <button className="outline" onClick={() => change({ age: 'all' })}>
          Show all ages
        </button>
      )}
      <button className={elsewhere && !outside ? 'quiet' : 'outline'} onClick={all}>
        See all {language === 'en' ? 'stories' : `${LANGUAGE[language]} stories`}
        {age !== 'all' && ` for ${short(age)}`}
      </button>
    </div>
  );
}

interface OptionsProps {
  /** Keeps the ids of the sheet and of the column apart. */
  place: string;
  language: ListLanguage;
  state: State;
  me: Person;
  rows: Row[];
  filters: Filters;
  change: (some: Partial<Filters>) => void;
}

function Options({ place, language, state, me, rows, filters, change }: OptionsProps) {
  const count = (kind: 'states' | 'subjects' | 'month', is: (r: Row) => boolean) =>
    rows.filter((r) => fits(r, filters, kind) && is(r)).length;
  /** Among someone's own work, only what is there is a choice. */
  const mine = rows.filter((r) => r.yours);
  const inView = (is: (r: Row) => boolean) => filters.view === 'all' || mine.some(is);
  const states = statesOf(language).filter(
    (s) => filters.states.includes(s) || (inView((r) => hasState(r, s)) && !(s === REVIEWED && me.role === 'admin')),
  );
  const subjects = SUBJECTS.filter((s) => filters.subjects.includes(s) || inView((r) => r.story.subject === s));
  const months = [...state.months.map((_, i) => i + 1).reverse(), ...(Object.keys(state.authors).length ? [0] : [])];
  const box = <T extends string>(kind: 'states' | 'subjects', value: T, chosen: T[], label: string, n: number) => {
    const on = chosen.includes(value);
    return (
      <label key={value} className="option">
        <input
          id={`${place}-${value}`}
          type="checkbox"
          checked={on}
          disabled={!n && !on}
          onChange={() => change({ [kind]: on ? chosen.filter((c) => c !== value) : [...chosen, value] })}
        />
        {label}
        <span>{n}</span>
      </label>
    );
  };
  return (
    <div className="options">
      {(states.length > 1 || filters.states.length > 0) && (
        <fieldset>
          <legend>State</legend>
          {states.map((s) => box('states', s, filters.states, stateName(language, s), count('states', (r) => hasState(r, s))))}
        </fieldset>
      )}
      {(subjects.length > 1 || filters.subjects.length > 0) && (
        <fieldset>
          <legend>Subject</legend>
          {subjects.map((s) => box('subjects', s, filters.subjects, SUBJECT[s], count('subjects', (r) => r.story.subject === s)))}
        </fieldset>
      )}
      <label className="option-title" htmlFor={`${place}-month`}>
        Month
      </label>
      <select
        id={`${place}-month`}
        value={filters.month ?? ''}
        onChange={(e) => change({ month: e.target.value === '' ? null : Number(e.target.value) })}
      >
        <option value="">Any month</option>
        {months.map((m) => {
          const n = count('month', (r) => r.month === m);
          return (
            <option key={m} value={m} disabled={!n && filters.month !== m}>
              {monthName(state, m)} ({n})
            </option>
          );
        })}
      </select>
    </div>
  );
}
