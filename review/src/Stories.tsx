import { AGE_SETS, type AgeSet } from '../../src/content/problems';
import { typeset } from '../../src/content/typography';
import { Icon } from '../../src/ui/icons';
import { Picture } from '../../src/ui/Picture';
import { approvals, statusOf, textOf, waitsFor, type Person, type State, type Status } from './rules';
import { STORIES } from './sample';
import { StatusChip } from './StatusChip';
import { AGE, STATUS, SUBJECT } from './words';

export type Filter = 'all' | 'mine' | Status;

interface Props {
  state: State;
  me: Person;
  filter: Filter;
  age: AgeSet | 'all';
  setFilter: (filter: Filter) => void;
  setAge: (age: AgeSet | 'all') => void;
}

export function Stories({ state, me, filter, age, setFilter, setAge }: Props) {
  const expert = me.role !== 'admin';
  const mine = STORIES.filter((s) => waitsFor(state, s, me));
  const ready = STORIES.filter((s) => statusOf(state, s) === 'ready').length;
  const shown = STORIES.filter(
    (s) =>
      (age === 'all' || s.ageSet === age) &&
      (filter === 'all' || (filter === 'mine' ? mine.includes(s) : statusOf(state, s) === filter)),
  );
  const weekOf = (id: string) => {
    const story = STORIES.find((s) => s.id === id)!;
    return STORIES.filter((s) => s.ageSet === story.ageSet && s.subject === story.subject).indexOf(story) + 1;
  };
  return (
    <main>
      <div className="page top">
        <h1>First month</h1>
        <p className="lead">
          {expert
            ? mine.length
              ? `${mine.length} ${mine.length === 1 ? 'story is' : 'stories are'} waiting for your review.`
              : 'Nothing is waiting for you.'
            : `${ready} of ${STORIES.length} stories are ready for release.`}
        </p>
        <div className="row">
          {expert && mine[0] && (
            <a className="main" href={`#story-${mine[0].id}`}>
              Review the next story
              <Icon name="right" />
            </a>
          )}
          {!expert && (
            <a className="main" href="#release">
              Go to release
              <Icon name="right" />
            </a>
          )}
        </div>
        <div className="filters">
          <label htmlFor="filter">Show</label>
          <select id="filter" value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
            <option value="all">All stories</option>
            {expert && <option value="mine">Waiting for me ({mine.length})</option>}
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
                            {SUBJECT[s.subject]}, week {weekOf(s.id)}
                          </small>
                          <StatusChip status={status} />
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
    </main>
  );
}
