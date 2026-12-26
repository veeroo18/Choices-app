import { useContext, useState } from 'react';
import { typeset } from '../../src/content/typography';
import { Icon } from '../../src/ui/icons';
import { Medal } from './Medal';
import { Recognition, type Period } from './recognition';
import { textOf, type Person, type Role, type State } from './rules';
import { ROLE } from './words';

/** So many people show at first. */
const FIRST = 20;

const PERIOD: Record<Period, string> = { this: 'This month', last: 'Last month', all: 'All time' };

/** Who gives their time, for everyone on the site to see. */
export function Reviewers({ me, state }: { me: Person; state: State }) {
  const recognition = useContext(Recognition);
  const [period, setPeriod] = useState<Period>('this');
  const [role, setRole] = useState<Role | 'all'>('all');
  const [all, setAll] = useState(false);
  const { ranking, reviewers, choices, medals } = recognition;
  const everyone = ranking(period);
  const shown = role === 'all' ? everyone : ranking(period, role);
  const own = shown.findIndex((r) => r.person.id === me.id);
  /** The person sees their own place without looking for it. */
  const rows = all ? shown : [...(own >= FIRST ? [shown[own]] : []), ...shown.slice(0, FIRST)];
  const top = everyone.filter((r) => r.place === 1 && r.count > 0);
  const roles = (Object.keys(ROLE) as Role[]).filter((r) => reviewers.some((p) => p.role === r));
  const leads = roles.flatMap((r) => {
    const first = ranking(period, r).filter((row) => row.place === 1 && row.count > 0);
    return first.length ? [{ role: r, people: first }] : [];
  });
  const hidden = reviewers.filter((p) => !choices(p).listed);
  const total = reviewers.reduce((sum, p) => sum + recognition.contribution(p)[period], 0);
  return (
    <main className="page">
      <h1>Reviewers</h1>
      <p className="lead">
        {total === 0
          ? 'The people who review the stories in their free time.'
          : `${total} ${total === 1 ? 'contribution' : 'contributions'} ${period === 'all' ? 'so far' : PERIOD[period].toLowerCase()}, given in free time.`}
      </p>
      {me.role === 'admin' && (
        <a className="quiet" href="#people">
          Add or remove people
          <Icon name="right" />
        </a>
      )}
      <div className="views periods" role="group" aria-label="Time">
        {(Object.keys(PERIOD) as Period[]).map((p) => (
          <button key={p} aria-pressed={p === period} onClick={() => setPeriod(p)}>
            {PERIOD[p]}
          </button>
        ))}
      </div>

      <div className="podium">
        {top.length > 0 && (
          <section className="top-reviewer">
            <h2>{top.length > 1 ? 'Top reviewers' : 'Top reviewer'}</h2>
            {top.map(({ person, count }) => (
              <a key={person.id} href={`#person-${person.id}`}>
                {medals(person).length > 0 && <Medal medal={medals(person).at(-1)!} />}
                <span>
                  <strong>{person.name}</strong>
                  {ROLE[person.role]}
                </span>
                <b>{count}</b>
              </a>
            ))}
          </section>
        )}
        <section className="leads">
          <h2>Leads by field</h2>
          {leads.length ? (
            <ul>
              {leads.map(({ role: r, people }) => (
                <li key={r}>
                  <span>{ROLE[r]}</span>
                  <strong>
                    {people.map(({ person }, i) => (
                      <span key={person.id}>
                        {i > 0 && ', '}
                        <a href={`#person-${person.id}`}>{person.name}</a>
                      </span>
                    ))}
                  </strong>
                </li>
              ))}
            </ul>
          ) : (
            <p>Nobody has reviewed a story in this time yet.</p>
          )}
        </section>
      </div>

      <section className="standing">
        <h2>Everyone</h2>
        <div className="filters">
          <label htmlFor="field">Field</label>
          <select id="field" value={role} onChange={(e) => setRole(e.target.value as Role | 'all')}>
            <option value="all">All fields</option>
            {roles.map((r) => (
              <option key={r} value={r}>
                {ROLE[r]}
              </option>
            ))}
          </select>
        </div>
        <ol>
          {rows.map(({ person, count, place }) => (
            <li key={person.id} data-me={person.id === me.id}>
              <span className="place">{count ? place : ''}</span>
              <a href={`#person-${person.id}`}>
                <strong>{person.name}</strong>
                <span>{ROLE[person.role]}</span>
              </a>
              {medals(person).length > 0 ? <Medal medal={medals(person).at(-1)!} /> : <span />}
              <b>{count}</b>
            </li>
          ))}
        </ol>
        {rows.length < shown.length && (
          <button className="outline" onClick={() => setAll(true)}>
            Show all {shown.length}
          </button>
        )}
        {hidden.length > 0 && (
          <p className="note">
            {hidden.length} {hidden.length === 1 ? 'reviewer prefers' : 'reviewers prefer'} not to be listed.
            {hidden.includes(me) && ' You are one of them. You can change that on your page.'}
          </p>
        )}
        <p className="note how">
          One contribution is a story reviewed after seeing every ending, or a note of yours that someone else solved. Checking a translation counts too. Approving and
          asking for changes count the same. Every story counts once.
        </p>
      </section>
      {me.role === 'admin' && <AdminPart state={state} />}
    </main>
  );
}

/** Stories in one subject each week: one for each of the four ages. */
const FIELD_WEEK = 4;

function AdminPart({ state }: { state: State }) {
  const { dispatch, votes } = useContext(Recognition);
  const liked = state.stories
    .map((story) => ({ story, count: votes(story.id).length }))
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  const weeks = Math.ceil(state.limits.write / FIELD_WEEK);
  return (
    <div className="admin-part">
      <section>
        <h2>Most liked by other fields</h2>
        <p className="note">Only you see this list. Votes come from people outside the story’s field.</p>
        {!liked.length && <p>No votes yet.</p>}
        <ol className="liked">
          {liked.map(({ story, count }) => (
            <li key={story.id}>
              <a href={`#story-${story.id}`}>{typeset(textOf(state, story).title)}</a>
              <b>{count}</b>
            </li>
          ))}
        </ol>
        <a className="quiet" href="#write">
          Story ideas from reviewers ({state.ideas.length})
          <Icon name="right" />
        </a>
      </section>
      <section className="form">
        <h2>What opens when</h2>
        {(
          [
            ['vote', 'Voting opens after'],
            ['write', 'Story writing opens after'],
          ] as const
        ).map(([key, label]) => (
          <div className="form" key={key}>
            <label htmlFor={`limit-${key}`}>{label}</label>
            <select
              id={`limit-${key}`}
              value={state.limits[key]}
              onChange={(e) => dispatch({ type: 'limits', limits: { ...state.limits, [key]: Number(e.target.value) } })}
            >
              {[5, 10, 25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n} reviewed stories in the app
                </option>
              ))}
            </select>
          </div>
        ))}
        <p className="note">
          With {FIELD_WEEK} new stories a week in each field, a finance or cyber security expert needs at least {weeks} weeks
          to reach {state.limits.write}.
        </p>
      </section>
    </div>
  );
}
