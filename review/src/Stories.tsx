import { useContext, useRef, useState } from 'react';
import { AGE_SETS, type AgeSet } from '../../src/content/problems';
import { typeset } from '../../src/content/typography';
import { Icon } from '../../src/ui/icons';
import { Picture } from '../../src/ui/Picture';
import { LanguageLinks } from './Languages';
import { approvals, isExpert, statusOf, textOf, waitsFor, type Person, type State, type Status } from './rules';
import { NewBadge, useUnread } from './PlayerNotes';
import { Recognition } from './recognition';
import { Server, type Dispatch } from './server';
import { StatusChip } from './StatusChip';
import { AGE, STATUS, SUBJECT } from './words';

export type Filter = 'all' | 'mine' | 'feedback' | Status;

interface Props {
  state: State;
  me: Person;
  filter: Filter;
  age: AgeSet | 'all';
  setFilter: (filter: Filter) => void;
  setAge: (age: AgeSet | 'all') => void;
  dispatch: Dispatch;
}

export function Stories({ state, me, filter, age, setFilter, setAge, dispatch }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const server = useContext(Server);
  const set = useContext(Recognition).set(me);
  /** Stories that reviewers wrote belong to no month. They come after the last one. */
  const written = Object.keys(state.authors);
  const groups = written.length ? [...state.months, written] : state.months;
  const month = Math.min(picked ?? state.months.length - 1, groups.length - 1);
  const groupName = (i: number) => (i < state.months.length ? `Month ${i + 1}` : 'Written by reviewers');
  const STORIES = state.stories.filter((s) => groups[month].includes(s.id));
  const expert = isExpert(me);
  const admin = me.role === 'admin';
  const mine = state.stories.filter((s) => waitsFor(state, s, me));
  const unread = useUnread();
  const withNew = state.stories.filter((s) => unread[s.id]);
  const ready = STORIES.filter((s) => statusOf(state, s) === 'ready').length;
  const shown = (filter === 'mine' ? mine : filter === 'feedback' ? withNew : STORIES).filter(
    (s) =>
      (age === 'all' || s.ageSet === age) &&
      (filter === 'all' || filter === 'mine' || filter === 'feedback' || statusOf(state, s) === filter),
  );
  const weekOf = (id: string) => {
    const story = state.stories.find((s) => s.id === id)!;
    return state.stories.filter((s) => s.ageSet === story.ageSet && s.subject === story.subject && !(s.id in state.authors)).indexOf(story) + 1;
  };
  return (
    <main>
      <div className="page top">
        <LanguageLinks now="en" />
        <h1>{filter === 'mine' ? 'Stories for you' : filter === 'feedback' ? 'New player feedback' : groups.length > 1 ? groupName(month) : 'First month'}</h1>
        <p className="lead">
          {expert
            ? mine.length
              ? `${mine.length} ${mine.length === 1 ? 'story is' : 'stories are'} waiting for your review.`
              : 'Nothing is waiting for you.'
            : !admin
              ? 'These are the English stories. Choose the language that you check above.'
              : `${ready} of ${STORIES.length} stories are ready for release.`}
        </p>
        <div className="row">
          {expert && mine[0] && (
            <a className="main" href={`#story-${(set.find((s) => !s.done)?.story ?? mine[0]).id}`}>
              Review the next story
              <Icon name="right" />
            </a>
          )}
          {admin && (
            <a className="main" href="#release">
              Go to release
              <Icon name="right" />
            </a>
          )}
          {!admin && (
            <a className="quiet" href="#welcome">
              How it works
            </a>
          )}
        </div>
        {expert && set.length > 0 && (
          <section className="set">
            <h2>{set.length === 3 ? 'Three stories for a tea break' : 'Your last stories for now'}</h2>
            <ol>
              {set.map(({ story, done }) => (
                <li key={story.id} data-earned={done}>
                  <span className="check">{done && <Icon name="tick" />}</span>
                  <a href={`#story-${story.id}`}>{typeset(textOf(state, story).title)}</a>
                </li>
              ))}
            </ol>
          </section>
        )}
        {withNew.length > 0 && filter !== 'feedback' && (
          <button className="quiet with-new" onClick={() => setFilter('feedback')}>
            <span className="new-badge">{withNew.reduce((n, s) => n + unread[s.id], 0)} new</span>
            <span>Player feedback on {withNew.length === 1 ? '1 story' : `${withNew.length} stories`}</span>
          </button>
        )}
        <div className="filters">
          {groups.length > 1 && filter !== 'mine' && filter !== 'feedback' && (
            <>
              <label htmlFor="month">Month</label>
              <select id="month" value={month} onChange={(e) => setPicked(Number(e.target.value))}>
                {groups.map((_, i) => (
                  <option key={i} value={i}>
                    {groupName(i)}
                  </option>
                ))}
              </select>
            </>
          )}
          <label htmlFor="filter">Show</label>
          <select id="filter" value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
            <option value="all">All stories</option>
            {expert && <option value="mine">Waiting for me ({mine.length})</option>}
            <option value="feedback">New player feedback ({withNew.length})</option>
            {(Object.keys(STATUS) as Status[]).map((s) => (
              <option key={s} value={s}>
                {STATUS[s]} ({STORIES.filter((x) => statusOf(state, x) === s).length})
              </option>
            ))}
          </select>
          <label htmlFor="age">Age group</label>
          <select id="age" value={age} onChange={(e) => setAge(e.target.value as AgeSet | 'all')}>
            <option value="all">All ages</option>
            {AGE_SETS.map((a) => (
              <option key={a} value={a}>
                {AGE[a]}
              </option>
            ))}
          </select>
        </div>
      </div>
      {shown.length === 0 && <p className="page empty">No stories here right now. Choose “All stories” to see the month.</p>}
      {AGE_SETS.filter((a) => shown.some((s) => s.ageSet === a)).map((a) => (
        <section key={a} className="band" data-age={a}>
          <div className="page">
            <h2>{AGE[a]}</h2>
            <ul className="tiles">
              {shown
                .filter((s) => s.ageSet === a)
                .map((s) => {
                  const { given, needed } = approvals(state, s);
                  const status = statusOf(state, s);
                  return (
                    <li key={s.id}>
                      <a href={`#story-${s.id}`}>
                        <Picture age={a} storyId={s.id} subject={s.subject} at="cover" />
                        <span>
                          <strong>{typeset(textOf(state, s).title)}</strong>
                          <small>
                            {SUBJECT[s.subject]}
                            {!(s.id in state.authors) && `, week ${weekOf(s.id)}`}
                          </small>
                          <span className="marks">
                            <StatusChip status={status} />
                            {unread[s.id] && <NewBadge n={unread[s.id]} />}
                          </span>
                          {status === 'review' && (
                            <small>
                              {given} of {needed} approved
                            </small>
                          )}
                        </span>
                      </a>
                    </li>
                  );
                })}
            </ul>
          </div>
        </section>
      ))}
      {server && admin && <AddMonth dispatch={dispatch} month={state.months.length + 1} />}
    </main>
  );
}

/** New stories come as one file, in the same form as the files in `src/content/problems`. */
function AddMonth({ dispatch, month }: { dispatch: Dispatch; month: number }) {
  const [problem, setProblem] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const add = async (file: File) => {
    setProblem('');
    try {
      await dispatch({ type: 'addStories', stories: JSON.parse(await file.text()) });
    } catch {
      setProblem('That file is not a list of stories.');
    }
    input.current!.value = '';
  };
  return (
    <section className="page settings add-month">
      <h2>Add the stories of month {month}</h2>
      <label htmlFor="stories-file">Story file (.json)</label>
      <input
        id="stories-file"
        ref={input}
        type="file"
        accept=".json,application/json"
        onChange={(e) => e.target.files?.[0] && add(e.target.files[0])}
      />
      <p className="note">
        The site checks the ids, the lengths and every path. The new stories then wait for review, and nothing reaches
        the app before your sign-off.
      </p>
      {problem && <p role="alert">{problem}</p>}
    </section>
  );
}
