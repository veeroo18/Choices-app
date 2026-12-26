import { useContext, useMemo, useRef, useState } from 'react';
import type { Role, State } from './rules';
import { Server, type Dispatch } from './server';
import { textOf } from './rules';
import { typeset } from '../../src/content/typography';
import { Recognition } from './recognition';
import { ROLE } from './words';

const CAN: Record<Role, string> = {
  admin: 'Edits stories, makes recordings, manages people and signs off the month. Can’t approve as an expert.',
  'child-psychologist': 'Reviews every story for under 18s. Each of them needs at least one.',
  psychologist: 'Reviews the stories about relations, and listens to recordings.',
  counsellor: 'Reviews the stories about relations, and listens to recordings.',
  'finance-consultant': 'Reviews the stories about finances. Each of them needs at least one.',
  'cyber-expert': 'Reviews the stories about cyber security. Each of them needs at least one.',
  'health-expert': 'Reviews health stories once the app has some. Comments on the others until then.',
  'language-checker': 'Corrects and approves the Marathi or Hindi. Does not approve the stories themselves.',
};

export function People({ state, dispatch }: { state: State; dispatch: Dispatch }) {
  const [name, setName] = useState('');
  const server = useContext(Server);
  const recognition = useContext(Recognition);
  const [role, setRole] = useState<Role>('child-psychologist');
  return (
    <main className="page">
      <h1>People</h1>
      <p className="lead">Each person has their own login and one role.</p>
      <a className="quiet" href="#welcome">
        See the welcome that new reviewers get
      </a>
      <ul className="people">
        {state.people.map((p) => (
          <li key={p.id}>
            <div>
              <strong>{p.name}</strong>
              <p>
                {ROLE[p.role]}. {p.closed ? 'Can’t log in any more. Earlier approvals still count.' : CAN[p.role]}
              </p>
            </div>
            <span>{p.role !== 'admin' && `${recognition.contribution(p).all} contributions`}</span>
            {server && !p.closed && <LoginLink id={p.id} name={p.name} />}
            {p.role !== 'admin' &&
              (state.log.some((e) => e.by === p.id) ? (
                <button className="outline" onClick={() => dispatch({ type: 'closePerson', id: p.id, closed: !p.closed })}>
                  {p.closed ? 'Open access' : 'Close access'}
                </button>
              ) : (
                <button className="outline" onClick={() => dispatch({ type: 'removePerson', id: p.id })}>
                  Remove
                </button>
              ))}
          </li>
        ))}
      </ul>
      <form
        className="form settings"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          if (await dispatch({ type: 'addPerson', person: { id: `p${Date.now()}`, name: name.trim(), role } })) setName('');
        }}
      >
        <h2>Add a reviewer</h2>
        <label htmlFor="name">Name</label>
        <input id="name" value={name} autoComplete="off" onChange={(e) => setName(e.target.value)} />
        <label htmlFor="role">Role</label>
        <select id="role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
          {(Object.keys(ROLE) as Role[])
            .filter((r) => r !== 'admin')
            .map((r) => (
              <option key={r} value={r}>
                {ROLE[r]}
              </option>
            ))}
        </select>
        <button className="main" disabled={!name.trim()}>
          Add
        </button>
        <p className="note">
          {server
            ? 'This sends nothing. Make a login link afterwards and send it to them yourself.'
            : 'Here it only adds an example.'}
        </p>
      </form>
    </main>
  );
}

function LoginLink({ id, name }: { id: string; name: string }) {
  const server = useContext(Server)!;
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');
  const make = async () => {
    setNote('');
    try {
      setLink((await server.link(id)).link);
      await server.refresh();
    } catch (e) {
      setNote((e as Error).message);
    }
  };
  return (
    <>
      <button className="outline" onClick={make}>
        Make a login link
      </button>
      {link && (
        <div className="login-link">
          <label htmlFor={`link-${id}`}>Login link for {name}</label>
          <div className="row">
            <input id={`link-${id}`} readOnly value={link} onFocus={(e) => e.target.select()} />
            <button
              className="main"
              onClick={() =>
                navigator.clipboard.writeText(link).then(
                  () => setNote('Copied.'),
                  () => setNote('Select the link and copy it.'),
                )
              }
            >
              Copy
            </button>
          </div>
          <p className="note">It works once, for 7 days. Whoever opens it first gets the login, so send it privately.</p>
        </div>
      )}
      {note && <p role="status">{note}</p>}
    </>
  );
}

/** So many lines show at first, and with every “Show more”. */
const LINES = 50;

export function Record({ state }: { state: State }) {
  const [shown, setShown] = useState(LINES);
  const list = useRef<HTMLDivElement>(null);
  const titles = useMemo(() => new Map(state.stories.map((s) => [s.id, textOf(state, s).title])), [state]);
  const total = state.log.length;
  const lines = state.log.slice(Math.max(0, total - shown)).reverse();
  const days = [...new Set(lines.map((e) => dayOf(e.at)))];
  return (
    <main className="page">
      <h1>Record</h1>
      <p className="lead">Who did what, and when. Lines are only added, never changed.</p>
      <div ref={list}>
        {days.map((day) => (
          <section key={day}>
            <h2 className="record-day">{day}</h2>
            <ol className="record">
              {lines
                .filter((e) => dayOf(e.at) === day)
                .map((e, i) => (
                  <li key={i} tabIndex={-1}>
                    <time dateTime={e.at}>{timeOf(e.at)}</time>
                    <div>
                      <strong>{e.text}</strong>
                      {e.storyId && titles.has(e.storyId) && <a href={`#story-${e.storyId}`}>{typeset(titles.get(e.storyId)!)}</a>}
                      <span>{state.people.find((p) => p.id === e.by)?.name ?? 'The site'}</span>
                    </div>
                  </li>
                ))}
            </ol>
          </section>
        ))}
      </div>
      <div className="more">
        {total > shown && (
          <button
            className="outline"
            onClick={() => {
              setShown(shown + LINES);
              requestAnimationFrame(() => list.current?.querySelectorAll('li')[shown]?.focus({ preventScroll: true }));
            }}
          >
            Show {Math.min(LINES, total - shown)} more
          </button>
        )}
        <p>
          {lines.length} of {total}
        </p>
      </div>
    </main>
  );
}

const dayOf = (at: string) => new Date(at).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const timeOf = (at: string) => new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
