import { useContext, useState } from 'react';
import type { Role, State } from './rules';
import { Server, type Dispatch } from './server';
import { textOf } from './rules';
import { typeset } from '../../src/content/typography';
import { Recognition } from './recognition';
import { ROLE, when } from './words';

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

export function Record({ state }: { state: State }) {
  return (
    <main className="page">
      <h1>Record</h1>
      <p className="lead">Who did what, and when. Lines are only added, never changed.</p>
      <ol className="record">
        {[...state.log].reverse().map((e, i) => {
          const story = state.stories.find((s) => s.id === e.storyId);
          return (
            <li key={i}>
              <time dateTime={e.at}>{when(e.at)}</time>
              <div>
                <strong>{e.text}</strong>
                {story && <a href={`#story-${story.id}`}>{typeset(textOf(state, story).title)}</a>}
                <span>{state.people.find((p) => p.id === e.by)?.name ?? 'The site'}</span>
              </div>
            </li>
          );
        })}
      </ol>
    </main>
  );
}
