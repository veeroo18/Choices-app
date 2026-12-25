import { useState } from 'react';
import type { Action, Role, State } from './rules';
import { STORIES } from './sample';
import { textOf } from './rules';
import { typeset } from '../../src/content/typography';
import { ROLE, when } from './words';

const CAN: Record<Role, string> = {
  admin: 'Edits stories, makes recordings, manages people and signs off the month. Can’t approve as an expert.',
  'child-psychologist': 'Reviews every story. Stories for under 18s need at least one of them.',
  psychologist: 'Reviews every story, and listens to recordings.',
  counsellor: 'Reviews every story, and listens to recordings.',
};

export function People({ state, dispatch }: { state: State; dispatch: (action: Action) => void }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState<Role>('child-psychologist');
  return (
    <main className="page">
      <h1>People</h1>
      <p className="lead">Each person has their own login and one role.</p>
      <ul className="people">
        {state.people.map((p) => (
          <li key={p.id}>
            <div>
              <strong>{p.name}</strong>
              <p>
                {ROLE[p.role]}. {CAN[p.role]}
              </p>
            </div>
            <span>{state.reviews.filter((r) => r.by === p.id).length} reviews</span>
            {p.role !== 'admin' && !state.log.some((e) => e.by === p.id) && (
              <button className="outline" onClick={() => dispatch({ type: 'removePerson', id: p.id })}>
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
      <form
        className="form settings"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          dispatch({ type: 'addPerson', person: { id: `p${Date.now()}`, name: name.trim(), role } });
          setName('');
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
        <p className="note">Here it only adds an example. The real site will send an invitation, after your yes.</p>
      </form>
    </main>
  );
}

export function Record({ state }: { state: State }) {
  return (
    <main className="page">
      <h1>Record</h1>
      <p className="lead">Who did what, and when. Lines are only added, never changed.</p>
      <ol className="record">
        {[...state.log].reverse().map((e, i) => {
          const story = STORIES.find((s) => s.id === e.storyId);
          return (
            <li key={i}>
              <time dateTime={e.at}>{when(e.at)}</time>
              <div>
                <strong>{e.text}</strong>
                {story && <a href={`#story-${story.id}`}>{typeset(textOf(state, story).title)}</a>}
                <span>{state.people.find((p) => p.id === e.by)?.name ?? 'Removed person'}</span>
              </div>
            </li>
          );
        })}
      </ol>
    </main>
  );
}
